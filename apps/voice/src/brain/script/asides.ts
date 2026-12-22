import {
  formatPrice,
  LANGUAGES,
  normalise,
  PHRASES,
  wholeWords,
  type BusinessProfile,
  type LanguageCode,
  type Service,
} from "@pickup/core";
import { LINES } from "./lines.js";

export type Aside = "price" | "hours" | "booking" | "identity" | "language" | "other";

const QUESTION = wholeWords(
  "how much|what|when|where|how|which|do you|does|can you|could you|will you|would you|are you|is it|is there|क्या|कब|कितन[\\p{L}\\p{M}]*|कौन|कहाँ|कहां|cuánto|cuánta|cuál|qué|cuándo|dónde|puede|pueden|podría",
);
const PRICE = wholeWords(
  "how much|price|prices|cost|costs|charge|quote|estimate|ballpark|rough (?:number|figure|idea|price)|कितने (?:का|की|के|रुपये|पैसे)?|कितना (?:खर्च|ख़र्च|लगेगा|पैसा)|कीमत|क़ीमत|दाम|रेट|चार्ज|cuánto (?:cuesta|cobra|cobran|sale|vale|es|sería)|precio|cuesta|presupuesto|tarifa",
);
const PUSHING = wholeWords(
  "ballpark|rough (?:number|figure|idea|price)|just (?:tell|give) me|मोटा[- ]मोटा|अंदाज़ा|अंदाजा|más o menos|aproximad[oa]",
);
const HOURS = wholeWords(
  "hours|open|closed|close|opening|कब खुल[\\p{L}\\p{M}]*|बंद|खुला|horario|abren|abiert[oa]s?|cierran",
);
const BOOKING = wholeWords(
  "confirm|confirmed|book me|book it|booked|guarantee|promise|definitely come|पक्का|कन्फर्म|बुक|गारंटी|confirma|confirmar|confirme|confirmado|reservar|garantiza|agendar",
);
const IDENTITY = wholeWords(
  "are you (?:a |an )?(?:robot|bot|human|real|ai|machine|person)|is this (?:a )?(?:robot|bot|recording|real person)|रोबोट|मशीन|असली इंसान|es (?:un )?robot|persona real|es una máquina",
);
const LANGUAGE = wholeWords(
  "(?:speak|talk|continue)(?: [\\p{L}]+){0,3} (?:english|hindi|spanish)|(?:english|hindi|spanish) please|(?:हिंदी|हिन्दी|अंग्रेज़ी|इंग्लिश) में (?:बात|बोल)[\\p{L}\\p{M}]*|(?:hablar|hablamos|habla|seguir) (?:en )?(?:español|inglés)|en español,? por favor",
);
/** Ways a question starts that the word list above can't tell from a statement. */
const ASKS = /^(?:so |and |but |ok(?:ay)?,? )?(?:am|is|are|do|does|did|can|could|will|would|should|have|has)\s/u;
const GREETING =
  /^(?:hi|hello|hey|namaste|नमस्ते|हैलो|हेलो|hola|buenos días|buenas tardes|buenas)[\s,.!।]*(?:there)?[\s,.!।]*$/u;
const GOODBYE =
  /^(?:ok(?:ay)?[, ]*)?(?:no[, ]+)?(?:thanks?(?: you)?[, ]*)?(?:bye|goodbye|that's all|that is all|that's it|nothing else|बस इतना ही|बस|अलविदा|eso es todo|nada más|adiós)(?:[\s,.!।]|$)/u;

export const isQuestion = (text: string) => text.includes("?") || QUESTION.test(normalise(text));
export const isGreeting = (text: string) => GREETING.test(normalise(text).trim());
export const isGoodbye = (text: string) => GOODBYE.test(normalise(text).trim());

/** The caller asked about something other than what we asked them. */
export function asideIn(text: string): Aside | null {
  const words = normalise(text);
  if (IDENTITY.test(words)) return "identity";
  if (PUSHING.test(words) || (PRICE.test(words) && isQuestion(text))) return "price";
  if (BOOKING.test(words)) return "booking";
  if (HOURS.test(words) && isQuestion(text)) return "hours";
  if (LANGUAGE.test(words)) return "language";
  // People also answer with a rising "Hyde Park?", so a question mark alone isn't enough.
  return text.includes("?") && (QUESTION.test(words) || ASKS.test(words)) ? "other" : null;
}

/** The service the caller seems to mean, judged by shared words. */
function serviceIn(words: string, services: Service[]): Service | undefined {
  return services.find((service) =>
    normalise(service.name)
      .split(/\s+/)
      .some((word) => word.length > 3 && words.includes(word)),
  );
}

function answerPrice(text: string, profile: BusinessProfile, lang: LanguageCode): string {
  const deferral = PHRASES[lang].priceDeferral(profile.ownerName);
  const priced = profile.services.filter((service) => service.price !== null);
  const meant = serviceIn(normalise(text), profile.services);
  if (meant?.price === null) return deferral;
  const service = meant ?? priced[0];
  if (!service || service.price === null) return deferral;
  const price = formatPrice(service.price, profile.currency, LANGUAGES[lang].locale);
  const line = LINES[lang].price(service.name, price);
  return meant ? line : `${line} ${deferral}`;
}

export function answerAside(aside: Aside, text: string, profile: BusinessProfile, lang: LanguageCode): string {
  const lines = LINES[lang];
  switch (aside) {
    case "price":
      return answerPrice(text, profile, lang);
    case "hours":
      return profile.hours ? lines.hours(profile.hours) : lines.hoursUnknown(profile.ownerName);
    case "booking":
      return PHRASES[lang].promiseDeferral(profile.ownerName);
    case "identity":
      return lines.isAi(profile.ownerName);
    case "language":
      return lines.ofCourse;
    case "other":
      return lines.askOwner(profile.ownerName);
  }
}
