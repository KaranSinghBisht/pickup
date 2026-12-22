import {
  formatPrice,
  LANGUAGES,
  normalise,
  PHRASES,
  wholeWords,
  type BusinessProfile,
  type LanguageCode,
  type Service,
  type Turn,
} from "@pickup/core";
import { LINES } from "./lines.js";

type Priced = Service & { price: number };

const VISIT = wholeWords("(?:home |house |site )?visits?|call-?outs?|visitas?|विज़िट|विजिट|visit charge");
/** "How much to come out?" asks for the visit price without saying so. */
const ASKS_TO_COME = wholeWords(
  "come|coming|come out|visit|visits|call-?out|venir|viene|vienen|visita|ir a (?:mi|la) casa|आने|आना|आओगे|आएंगे|आएँगे|विज़िट|विजिट",
);

const isPriced = (service: Service | undefined): service is Priced => service !== undefined && service.price !== null;

/** Service names are written in the owner's language, unless the letters say otherwise. */
function languageOf(name: string, profile: BusinessProfile): LanguageCode {
  if (/\p{Script=Devanagari}/u.test(name)) return "hi";
  return profile.ownerLanguage === "hi" ? "en" : profile.ownerLanguage;
}

/** The service the caller named, judged by shared words. */
function serviceNamed(question: string, services: Service[]): Service | undefined {
  return services.find((service) =>
    normalise(service.name)
      .split(/\s+/)
      .some((word) => word.length > 3 && question.includes(word)),
  );
}

function priceLine(service: Priced, profile: BusinessProfile, lang: LanguageCode): string {
  const lines = LINES[lang];
  const price = formatPrice(service.price, profile.currency, LANGUAGES[lang].locale);
  if (VISIT.test(normalise(service.name))) return lines.visitPrice(price);
  return languageOf(service.name, profile) === lang ? lines.price(service.name, price) : lines.thatPrice(price);
}

/** Answers a price question with the owner's own prices, and only defers what they didn't set. */
export function answerPrice(
  text: string,
  profile: BusinessProfile,
  lang: LanguageCode,
  history: readonly Turn[],
): string {
  const question = normalise(text);
  const deferral = PHRASES[lang].priceDeferral(profile.ownerName);
  const visit = profile.services.find((service) => VISIT.test(normalise(service.name)));
  const asked = serviceNamed(question, profile.services) ?? (ASKS_TO_COME.test(question) ? visit : undefined);
  if (asked) return isPriced(asked) ? priceLine(asked, profile, lang) : deferral;

  // They asked about something we have no price for, so offer the one price that applies to any job.
  const general = isPriced(visit) ? priceLine(visit, profile, lang) : null;
  const alreadySaid = general !== null && history.some((turn) => turn.who === "agent" && turn.text.includes(general));
  return general && !alreadySaid ? `${general} ${LINES[lang].workPrice(profile.ownerName)}` : deferral;
}
