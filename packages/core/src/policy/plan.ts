import type { LanguageCode } from "../languages.ts";
import { clocksIn, daysIn, sameClock } from "./clock.ts";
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

/**
 * The day or time in a sentence that isn't the owner's, or null. Unlike a promise,
 * it counts in a question or after a "no": a customer who hears "5 PM" remembers 5 PM.
 */
export function otherTime(sentence: string, ownersTime: string): string | null {
  const [words, planned] = [wordsIn(sentence), wordsIn(ownersTime)];
  const [ownersClock] = clocksIn(planned);
  const clock = clocksIn(words).find((said) => !ownersClock || !sameClock(said, ownersClock));
  if (clock) return `${clock.hour}:${String(clock.minute).padStart(2, "0")}${clock.half ? ` ${clock.half}` : ""}`;
  const ownersDays = daysIn(planned);
  return daysIn(words).find((day) => !ownersDays.includes(day)) ?? null;
}
