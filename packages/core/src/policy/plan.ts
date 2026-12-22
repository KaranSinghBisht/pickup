import type { LanguageCode } from "../languages.ts";
import { clausesUnless } from "./clauses.ts";
import { clocksIn, sameClock, type Clock } from "./clock.ts";
import { daysIn, otherPartOfDay } from "./days.ts";
import { normalise, wholeWords } from "./text.ts";

/** Plain words for a visit. Anything else, such as "definitely", "booked" or "seven", isn't the owner's. */
const PLAIN_WORDS: Record<LanguageCode, string> = {
  en: "yes so that s will ll can is are re be there come coming visit arrive arriving see expect she he they you your to at on the",
  hi: "हाँ हां जी आप आपके पास यहाँ घर को पर में का के की समय दिन है हैं वे वो यह आ आएगा आएगी आएंगे आएँगे जाएगा जाएगी जाएंगे जाएँगे रहे रही पहुँचेंगे पहुंचेंगे",
  es: "sí el la las a al irá vendrá llegará pasará estará allí ahí va ir venir su casa usted en",
};

/** Words and times, with "4:00 p. m." and "4 PM" read the same, and "5.30" and "5 45 PM" as times. "10:30" stays whole, so it isn't 10. */
function wordsIn(text: string): string[] {
  const tidy = normalise(text)
    .replace(/(?<!\p{L})([ap])\.?\s?m(?!\p{L})/gu, "$1m")
    .replace(/(?<![\d$₹€£.,])(\d{1,2})\.([0-5]\d)(?![\d.])/g, "$1:$2")
    .replace(/(?<!\d)(\d{1,2}) ([0-5]\d)(?= ?[ap]m(?!\p{L}))/gu, "$1:$2")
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

const OPENING = wholeWords("open|opens|close|closes|closed|(?:our|the|opening|business|office|working) hours|hours are|abrimos|abre|abiert[oa]s?|cerramos|cierra|cerrad[oa]s?|horario|खुला|खुले|खुलता|खुलते|बंद");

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
    "(?:बता|पूछ|पहुँचा|पहुंचा|भेज) (?:दिया जाएगा|दूँगा|दूंगा|दूँगी|दूंगी|लूँगा|लूंगा|लूँगी|लूंगी)|नोट कर (?:लिया|लेता|लेती|लूँगा|लूँगी)",
);
/** Politeness, and the customer's own call: "Can I help with anything else today?", "You called this morning." */
const SMALL_TALK = wholeWords(
  "(?:anything|something) else|help you|about (?:your|the) (?:call|message)|asked me to call you|thanks?|thank you|your (?:time|day)|sorry to (?:call|bother|disturb)|you (?:called|phoned|rang)|" +
    "sobre su (?:llamada|mensaje)|algo más|ayudar\\p{L}*|gracias|llamó|और कुछ|कुछ और|मदद|की कॉल के बारे में|धन्यवाद|शुक्रिया|आपने (?:कॉल|फ़ोन|फोन)",
);
/** Passing on a wish is fine. Saying that the visit is at another time isn't. */
const AS_A_VISIT = wholeWords(
  "your (?:visit|appointment|booking)|see you|(?:is|are) coming|will be there|comes|will (?:come|visit|arrive)|expecting|booked|scheduled|" +
    "su (?:visita|cita)|irá|vendrá|आपकी (?:विज़िट|विजिट|अपॉइंटमेंट)|की (?:विज़िट|विजिट)",
);
const NOW = new Set(["today", "hoy", "आज", "कल"]);
/** Other days and times without a name or a number. */
const ELSEWHEN = wholeWords(
  "the day (?:after|before)|the (?:next|following) (?:day|week)|next week|(?<!(?:good|great|nice|lovely) )weekend|(?<!(?:done|finished) )in (?!a minute)[\\p{L}\\d]+ (?:hours?|minutes?|days?|weeks?)|" +
    "día siguiente|próxima semana|semana que viene|(?<!buen )fin de semana|(?:en|dentro de) [\\p{L}\\d]+ (?:horas?|minutos?|días?|semanas?)|" +
    "अगले (?:दिन|हफ़्ते|हफ्ते|सप्ताह)|वीकेंड",
);
/** Prices, and "24/7". */
const NOT_TIMES = /[$₹€£]\s?\d[\d,.]*|24\/7/g;

const asText = ({ hour, minute, half }: Clock) => `${hour}:${String(minute).padStart(2, "0")}${half ? ` ${half}` : ""}`;

/** True when the owner's words name this day. "This Friday" is theirs too, unless they gave a date further off. */
function isOwnersDay(day: string, ownersDays: readonly string[]): boolean {
  const hasDate = ownersDays.some((name) => /^\d/.test(name));
  return ownersDays.includes(!hasDate && day.startsWith("this ") ? day.slice("this ".length) : day);
}

/**
 * The day or time in a sentence that isn't the owner's, or null. Unlike a promise,
 * it counts in a question or after a "no": a customer who hears "5 PM" remembers 5 PM.
 */
export function otherTime(sentence: string, ownersTime: string): string | null {
  const planned = wordsIn(ownersTime);
  const [ownersClock] = clocksIn(planned);
  const ownersDays = daysIn(planned);
  const ownersHour = ownersClock?.half ? (ownersClock.hour % 12) + (ownersClock.half === "pm" ? 12 : 0) : null;
  const otherIn = (clause: string): string | null => {
    const words = wordsIn(clause);
    const isSmallTalk = SMALL_TALK.test(clause) && !AS_A_VISIT.test(clause);
    const clocks = clocksIn(words, true);
    const clock = clocks.find((said) => !ownersClock || !sameClock(said, ownersClock));
    if (clock) return asText(clock);
    const day = daysIn(words).find((name) => !isOwnersDay(name, ownersDays) && !(isSmallTalk && NOW.has(name)));
    const other = day ?? clause.match(ELSEWHEN)?.[0];
    if (other || isSmallTalk || clocks.length > 0 || ownersHour === null) return other ?? null;
    return otherPartOfDay(words, ownersHour);
  };
  const said = normalise(sentence).replace(NOT_TIMES, " ");
  return clausesUnless(said, (clause) => PASSING_ON.test(clause) && !AS_A_VISIT.test(clause)).map(otherIn).find(Boolean) ?? null;
}
