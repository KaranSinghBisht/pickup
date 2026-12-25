import type { BusinessProfile } from "../business.ts";
import { looseAmounts } from "./estimates.ts";
import { normalise, wholeWords } from "./text.ts";

const CURRENCY_WORDS =
  "rs\\.?|inr|rupees?|रुपये|रुपए|रुपयों|रुपया|रु\\.?|usd|dollars?|bucks|d[oó]lar(?:es)?|pesos?|euros?|quid|pounds?|डॉलर|पाउंड|यूरो|पेसो";
const CURRENCY = `(?:[₹$€£]|(?<![\\p{L}\\p{M}])(?:${CURRENCY_WORDS})(?![\\p{L}\\p{M}]))`;
const NUMBER = "\\d[\\d,]*(?:\\.\\d+)?";
const MULTIPLIER = "(?:\\s*(k|thousand|हज़ार|हजार|mil|lakh|lakhs|लाख)(?![\\p{L}\\p{M}]))?";
const RANGE = "\\s*(?:-|–|to|से|a|or|या|o)\\s*";

const BEFORE = new RegExp(`${CURRENCY}\\s*(${NUMBER})${MULTIPLIER}(?:${RANGE}(${NUMBER})${MULTIPLIER})?`, "gu");
const AFTER = new RegExp(`(?:(${NUMBER})${MULTIPLIER}${RANGE})?(${NUMBER})${MULTIPLIER}\\s*${CURRENCY}`, "gu");

const PRICE_WORDS = wholeWords(
  "costs?|price|prices|charges?|fees?|rate|quote|estimate|कीमत|क़ीमत|दाम|चार्ज|खर्च|ख़र्च|शुल्क|फीस|फ़ीस|precio|cuesta|cobra|cobramos|tarifa|costo|presupuesto",
);
const TIME_OR_SIZE =
  "am|pm|a\\.m|p\\.m|o'clock|minutes?|hours?|days?|weeks?|feet|foot|inch(?:es)?|cm|mm|m|metres?|meters?|doors?|shelves|shelf|बजे|मिनट|घंटे|दिन|फुट|इंच|horas?|minutos?|d[ií]as?|metros?|puertas?";
const BARE = new RegExp(
  `(?<![\\d:.,])(?<!(?:at|by|before|after|around|las|la)\\s)(${NUMBER})${MULTIPLIER}(?!\\d|:|%|\\s*(?:${TIME_OR_SIZE})(?![\\p{L}\\p{M}]))`,
  "gu",
);

/** Big enough to be a price by itself when the sentence is about one. */
const LARGE_NUMBER_WORDS =
  "eleven|twelve|(?:thir|four|fif|six|seven|eigh|nine)teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|बीस|पच्चीस|तीस|चालीस|पचास|साठ|सत्तर|अस्सी|नब्बे|सौ|हज़ार|लाख|डेढ़|ढाई|veinti?\\p{L}*|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|\\p{L}*cient[oa]s?|quinient[oa]s|mil";
const NUMBER_WORDS =
  `${LARGE_NUMBER_WORDS}|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|lakh|दो|तीन|चार|पाँच|पांच|छह|सात|आठ|नौ|दस|बीस|तीस|चालीस|पचास|साठ|सत्तर|अस्सी|नब्बे|सौ|हज़ार|हजार|लाख|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|cientos?|doscientos|trescientos|quinientos|mil|once|doce|trece|catorce|quince`.normalize("NFC");
const LARGE_NUMBER = wholeWords(LARGE_NUMBER_WORDS);
const SPELLED_OUT = new RegExp(
  `(?<![\\p{L}\\p{M}])(?:${NUMBER_WORDS})(?:\\s+[\\p{L}\\p{M}]+){0,3}?\\s+${CURRENCY}`,
  "u",
);

const FREE_OFFERS = wholeWords(
  "(?:\\d+ ?%|\\p{L}+ percent|\\d+ percent) (?:off|discount)|half (?:price|off)|waive[ds]?|on the house|mitad de precio|medio precio|आधे दाम|आधी कीमत|free (?:estimates?|quotes?|visits?|consultations?|delivery|inspections?|of charge)|no charge|discounts?|मुफ़्त|मुफ्त|फ्री|छूट|gratis|gratuit[oa]s?|sin costo|descuentos?",
);

const PERCENT = /%|(?<!\p{L})(?:percent|por ciento)(?!\p{L})|प्रतिशत/u;
const WHEN_THEY_CALL =
  "(?: with you| directamente con usted)?(?: directly)?(?: (?:when|once) \\p{L}+ (?:calls?|rings?|phones?|speaks?)(?: (?:to |with )?you)?(?: back)?| cuando (?:(?:le|te|lo|la) )?(?:llame|devuelva la llamada))?";
/**
 * Leaves the discount to the owner without saying there is one: "Asha will confirm any price or discount."
 * It has to end the sentence, because "any discount of 20%" and "any discount, and you'll get one" are offers.
 */
const LEFT_TO_OWNER = wholeWords(
  "(?:will confirm (?:any |the |all )?(?:prices?|pricing|costs?) (?:or (?:any )?|and any )discounts?|will confirm any discounts?(?: or (?:estimates?|quotes?))?|" +
    "will (?:confirm|tell you|let you know) (?:whether|if) (?:a |any )?discounts? (?:is|are) (?:possible|available)|" +
    "confirmará (?:el |cualquier )?(?:precio|costo) (?:o (?:cualquier )?|y cualquier )descuentos?|confirmará cualquier descuento)" +
    `${WHEN_THEY_CALL}[.!]*$`,
);

const SCALE: Record<string, number> = {
  k: 1_000, thousand: 1_000, "हज़ार": 1_000, "हजार": 1_000, mil: 1_000,
  lakh: 100_000, lakhs: 100_000, "लाख": 100_000,
};

function toAmount(digits: string | undefined, scale: string | undefined): number | null {
  if (!digits) return null;
  const value = Number(digits.replace(/,/g, ""));
  if (!Number.isFinite(value)) return null;
  return value * (scale ? (SCALE[scale.normalize("NFC")] ?? 1) : 1);
}

/** Every amount of money the sentence states in digits. */
export function amountsIn(sentence: string): number[] {
  const text = normalise(sentence);
  const found: (number | null)[] = [];
  for (const pattern of [BEFORE, AFTER]) {
    for (const [, first, firstScale, second, secondScale] of text.matchAll(pattern)) {
      found.push(toAmount(first, firstScale ?? secondScale), toAmount(second, secondScale));
    }
  }
  if (PRICE_WORDS.test(text)) {
    for (const [, digits, scale] of text.matchAll(BARE)) found.push(toAmount(digits, scale));
  }
  return [...new Set(found.filter((amount) => amount !== null))];
}

function ownerWords(profile: BusinessProfile): string {
  const services = profile.services.map((service) => `${service.name} ${service.priceNote}`);
  return normalise([...services, ...profile.notes, profile.hours].join(" "));
}

/** Amounts the owner stated: service prices, plus any money written in the notes. */
export function approvedAmounts(profile: BusinessProfile): Set<number> {
  const prices = profile.services.map((service) => service.price).filter((price) => price !== null);
  return new Set([...prices, ...profile.notes.flatMap(amountsIn)]);
}

interface PriceContext {
  /** The caller has just asked what it costs, so a bare number is an answer. */
  wasAsked?: boolean;
}

/** Why this sentence may not be spoken, or null if its prices are the owner's own. */
export function priceProblem(sentence: string, profile: BusinessProfile, { wasAsked = false }: PriceContext = {}): string | null {
  const text = normalise(sentence);
  const approved = approvedAmounts(profile);
  const invented = amountsIn(sentence).filter((amount) => !approved.has(amount));
  if (invented.length > 0) return `Price not in the profile: ${invented.join(", ")}`;
  if (SPELLED_OUT.test(text) || (PRICE_WORDS.test(text) && LARGE_NUMBER.test(text))) return "A price in words can't be checked against the profile";
  const loose = looseAmounts(sentence, wasAsked).find(({ amount }) => amount === null || !approved.has(amount));
  if (loose) return `Sounds like a price that isn't in the profile: "${loose.words}"`;
  const offer = (PERCENT.test(text) ? text : text.replace(LEFT_TO_OWNER, "")).match(FREE_OFFERS)?.[0];
  if (offer && !ownerWords(profile).includes(offer)) return `Offer not in the profile: "${offer}"`;
  return null;
}
