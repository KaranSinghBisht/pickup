import type { LanguageCode } from "../languages.ts";
import { clausesUnless } from "./clauses.ts";
import { clocksIn, daysIn, halfIn, sameClock, type Clock } from "./clock.ts";
import { normalise, wholeWords } from "./text.ts";

/** Plain words for a visit. Anything else, such as "definitely", "booked" or "seven", isn't the owner's. */
const PLAIN_WORDS: Record<LanguageCode, string> = {
  en: "yes so that s will ll is are re be there come coming visit arrive arriving see expect she he they you your to at on the",
  hi: "हाँ हां जी आप आपके पास यहाँ घर को पर में का के की समय दिन है हैं वे वो यह आ आएगा आएगी आएंगे आएँगे जाएगा जाएगी जाएंगे जाएँगे रहे रही पहुँचेंगे पहुंचेंगे",
  es: "sí el la las a al irá vendrá llegará pasará estará allí ahí va ir venir su casa usted en",
};

/** Words and times, with "4:00 p. m." and "4 PM" read the same. "10:30" stays whole, so it isn't 10. */
function wordsIn(text: string): string[] {
  const tidy = normalise(text)
    .replace(/(?<!\p{L})([ap])\.?\s?m(?!\p{L})/gu, "$1m")
    .replace(/(\d):00(?!\d)/g, "$1");
  return tidy.match(/\d+(?::\d+)?|[\p{L}\p{M}]+/gu) ?? [];
}

/** Where one list of words appears whole and in order inside another, or -1. */
function findPhrase(words: string[], phrase: string[]): number {
  return words.findIndex((_, start) => phrase.every((word, index) => words[start + index] === word));
}

/**
 * True when a sentence gives the owner's day and time whole, and adds only plain words.
 * Parts aren't enough: "January 2 at 4 PM" holds all it takes to say "at 2 PM".
 */
export function repeatsPlan(sentence: string, plannedVisit: string, ownerName: string, lang: LanguageCode): boolean {
  const words = wordsIn(sentence);
  const planned = wordsIn(plannedVisit);
  const start = findPhrase(words, planned);
  if (planned.length === 0 || start === -1) return false;
  const plain = new Set([ownerName, PLAIN_WORDS[lang]].flatMap(wordsIn));
  return [...words.slice(0, start), ...words.slice(start + planned.length)].every((word) => plain.has(word));
}

const OPENING = wholeWords("open|opens|close|closes|closed|hours|abrimos|abre|abiert[oa]s?|cerramos|cierra|cerrad[oa]s?|horario|खुला|खुले|खुलता|खुलते|बंद");

/**
 * True for "We're open 9 AM to 7 PM". With the owner's name, or a single time, it
 * may be about the visit instead: "The valve is closed, so 5 PM."
 */
export function isOpeningHours(sentence: string, ownerName: string): boolean {
  const text = normalise(sentence);
  return OPENING.test(text) && !text.includes(normalise(ownerName)) && clocksIn(wordsIn(sentence)).length !== 1;
}

/** Passing on what the customer wants: "I'll tell Asha that Monday suits you better." Not "I'll tell you". */
const PASSING_ON = wholeWords(
  "i(?:'ll| will|'ve| have| can)(?: also)? (?:(?:tell|ask|let|told|asked)(?! you)|pass|passed|mention|note|noted)|" +
    "(?:le|se lo) (?:diré|pasaré|preguntaré|comentaré|paso|comento)|voy a (?:decirle|pasarle|preguntarle|comentarle)|anot(?:o|é|aré)|he anotado|" +
    "(?:बता|पूछ|पहुँचा|पहुंचा|भेज) (?:दूँगा|दूंगा|दूँगी|दूंगी|लूँगा|लूंगा|लूँगी|लूंगी)|नोट कर (?:लिया|लेता|लेती|लूँगा|लूँगी)",
);
/** Politeness, and the customer's own call: "Can I help with anything else today?", "You called this morning." */
const SMALL_TALK = wholeWords(
  "(?:anything|something) else|help you|thanks?|thank you|your time|you (?:called|phoned|rang)|" +
    "algo más|ayudar\\p{L}*|gracias|llamó|और कुछ|कुछ और|मदद|धन्यवाद|शुक्रिया|आपने (?:कॉल|फ़ोन|फोन)",
);
const NOW = new Set(["today", "hoy", "आज"]);

const asText = ({ hour, minute, half }: Clock) => `${hour}:${String(minute).padStart(2, "0")}${half ? ` ${half}` : ""}`;

/**
 * The day or time in a sentence that isn't the owner's, or null. Unlike a promise,
 * it counts in a question or after a "no": a customer who hears "5 PM" remembers 5 PM.
 */
export function otherTime(sentence: string, ownersTime: string): string | null {
  const planned = wordsIn(ownersTime);
  const [ownersClock] = clocksIn(planned);
  const ownersDays = daysIn(planned);
  const otherIn = (clause: string): string | null => {
    const words = wordsIn(clause);
    const isSmallTalk = SMALL_TALK.test(clause);
    const clocks = clocksIn(words);
    const clock = clocks.find((said) => !ownersClock || !sameClock(said, ownersClock));
    if (clock) return asText(clock);
    const day = daysIn(words).find((name) => !ownersDays.includes(name) && !(isSmallTalk && NOW.has(name)));
    if (day || isSmallTalk || clocks.length > 0) return day ?? null;
    const half = halfIn(words);
    return half && ownersClock?.half && half !== ownersClock.half ? half : null;
  };
  return clausesUnless(normalise(sentence), (clause) => PASSING_ON.test(clause)).map(otherIn).find(Boolean) ?? null;
}
