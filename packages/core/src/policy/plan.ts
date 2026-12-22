import type { LanguageCode } from "../languages.ts";
import { normalise } from "./text.ts";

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

/** True when a sentence says who is coming and when, exactly as the owner planned it, and nothing more. */
export function repeatsPlan(sentence: string, plannedVisit: string, ownerName: string, lang: LanguageCode): boolean {
  const allowed = new Set([plannedVisit, ownerName, PLAIN_WORDS[lang]].flatMap(wordsIn));
  return wordsIn(sentence).every((word) => allowed.has(word));
}
