import { normalise, wholeWords } from "./text.ts";

/*
 * Prices said without a currency: "around four hundred", "400 or so". A number is only
 * a price if nothing else explains it, so sizes, times, addresses and phone numbers go first.
 */

const LETTER = "[\\p{L}\\p{M}]";
const SMALL = "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve";
const UNITS =
  "am|pm|a\\.\\s?m|p\\.\\s?m|o'clock|%|percent|por ciento|प्रतिशत|" +
  "(?:second|minute|hour|day|week|month|year|foot|inch|mile|yard|metre|meter|litre|liter|gallon|door|room|pipe|step|people|time|psi|volt|amp|watt|degree)s?|feet|inches|cm|mm|m|km|ft|lbs?|" +
  "segundos?|minutos?|horas?|d[ií]as?|semanas?|meses|mes|años?|metros?|kil[oó]metros?|millas?|litros?|galones|galón|puertas?|personas?|veces|grados?|" +
  "सेकंड|मिनट|घंटे|घंटा|घंटों|दिन|हफ़्ते|हफ्ते|महीने|साल|फुट|इंच|मीटर|किलोमीटर|लीटर|बजे|लोग|बार";
/** What may stand between a number and its unit: "30 to 45 minutes", "40-gallon". */
const HAS_UNIT = `(?:\\s*(?:-|–|to|or|a|o|से|या)\\s*(?:\\d+|${LETTER}+))?[\\s-]*(?:${UNITS})(?!${LETTER})`;

const STREETS = "street|st|avenue|ave|road|rd|lane|ln|drive|dr|boulevard|blvd|way|court|ct|place|highway|hwy";
const HOUSES = "apartment|apt|unit|suite|flat|house|room|number|zip|highway|calle|avenida|apartamento|casa|número|फ्लैट|मकान|नंबर|सेक्टर|गली";
const NOT_MONEY = [
  // Phone numbers and other long strings of digits.
  /\+?\d[\d-]*(?:[\s.()-]+\d{2,}){2,}|\d{3}-\d{4}|\d{7,}/gu,
  /\d+:\d+/gu,
  new RegExp(`\\d+\\s+(?:${LETTER}+\\.?\\s+){0,2}(?:\\d+(?:st|nd|rd|th)\\s+)?(?:${STREETS})(?!${LETTER})`, "gu"),
  new RegExp(`(?<!${LETTER})(?:${HOUSES})\\s+#?\\d+`, "gu"),
  /\d+(?:st|nd|rd|th|º|ª)(?!\p{L})/gu,
  /(?<!\p{L})(?:built|since|from|in|desde|en)\s+(?:around\s+|about\s+)?(?:19|20)\d\d(?!\d)/gu,
];

const DIGITS = `(?<![\\d.,])\\d[\\d,]*(?:\\.\\d+)?(?![\\d])(?!${HAS_UNIT})`;
const TENS = "twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety";
const SPOKEN_TENS = "treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|तीस|चालीस|पचास|साठ|सत्तर|अस्सी|नब्बे";
const HUNDREDS =
  `(?:(?:a|${SMALL}|a couple|a couple of|a few|several)\\s+)?(?:hundred|thousand|grand)|` +
  `(?:${LETTER}+\\s+)?mil|cien(?:to)?|${LETTER}*cient[oa]s|quinient[oa]s|(?:${LETTER}+\\s+)?(?:सौ|हज़ार|हजार|लाख)`;
/** "Four thirty" is a time, so a round number of tens can't follow a clock hour. */
const WORDS = `(?<!${LETTER})(?:${HUNDREDS}|(?<!(?:${SMALL})[\\s-])(?:${TENS}|${SPOKEN_TENS}))(?!${LETTER})(?!${HAS_UNIT})`.normalize("NFC");
const AMOUNT = `(?:${DIGITS}|${WORDS})`;

const ROUGHLY =
  "about|around|roughly|approximately|probably|maybe|say|usually|typically|between|from|up to|at least|at most|under|over|more than|less than|" +
  "unos|unas|como|alrededor de|aproximadamente|entre|desde|hasta|más de|menos de|quizás?|करीब|क़रीब|लगभग|तकरीबन|शायद";
const COMES_TO =
  "(?:it|that|this)(?:'ll| will|'d| would| should| might| could|'s| is)(?: \\p{L}+)? be|(?:it|that|this)(?:'ll|'d) be|runs?(?: you)?|sets? you back|looking at|comes? to|works? out (?:at|to)|totals?|for|" +
  "ser[ií]an?|son|sale(?:n|)(?: en)?|saldr[ií]an?(?: en)?|queda(?:r[ií]a)? en|deja en";
const GAP = `(?:\\s+(?:${ROUGHLY}|a|the|otros?))*\\s+`;
const LEADS = new RegExp(`(?<!${LETTER})(?:${ROUGHLY}|${COMES_TO})${GAP}(${AMOUNT})`.normalize("NFC"), "gu");
const FOLLOWS = new RegExp(
  `(${AMOUNT})\\s*,?\\s*(?:or so|or thereabouts|ish|tops|max|más o menos|aproximadamente|(?:तक )?(?:लग|पड़|हो)\\p{L}*\\p{M}*|के (?:आसपास|करीब))`.normalize("NFC"),
  "gu",
);
const ANY = new RegExp(`(${AMOUNT})`, "gu");
/** "Two fifty" for 250. Only a price when a price was asked for. */
const SHORTHAND = new RegExp(`(?:^|say,? |it's |about )(?:${SMALL}) (?:fifty|seventy[- ]five)[.!]?$`, "u");

const PRICE_QUESTION = wholeWords(
  "how much|costs?|prices?|pricing|charges?|fees?|rates?|quote|estimate|ballpark|expensive|cheap(?:er)?|afford|pay|" +
    "cu[aá]nto|cobran?|cuesta|precios?|tarifa|presupuesto|costo|caro|barato|pagar|कितना|कितने|कितनी|दाम|कीमत|क़ीमत|चार्ज|खर्च|ख़र्च|फीस|फ़ीस|पैसे|महंगा|सस्ता",
);

/** Below this, a bare number is more likely an hour or a count. */
const SMALLEST_PRICE = 25;

interface Loose {
  /** The words that sound like an amount. */
  words: string;
  /** Null when it was said in words, which can't be compared with the owner's prices. */
  amount: number | null;
}

function withoutOtherNumbers(sentence: string): string {
  return NOT_MONEY.reduce((text, pattern) => text.replace(pattern, " … "), normalise(sentence));
}

function toLoose(words: string): Loose | null {
  if (!/^\d/.test(words)) return { words, amount: null };
  const amount = Number(words.replace(/,/g, ""));
  return amount >= SMALLEST_PRICE ? { words, amount } : null;
}

/** Amounts that sound like a price though nothing says so. After a price question, any amount does. */
export function looseAmounts(sentence: string, wasAsked: boolean): Loose[] {
  const text = withoutOtherNumbers(sentence);
  const patterns = wasAsked ? [ANY] : [LEADS, FOLLOWS];
  const found = patterns.flatMap((pattern) => [...text.matchAll(pattern)].map((match) => toLoose(match[1]!)));
  if (wasAsked && SHORTHAND.test(text)) found.push({ words: text, amount: null });
  return found.filter((each) => each !== null);
}

/** True when the caller asks what something costs, or names a figure of their own. */
export function asksPrice(words: string): boolean {
  return PRICE_QUESTION.test(normalise(words)) || looseAmounts(words, false).length > 0;
}
