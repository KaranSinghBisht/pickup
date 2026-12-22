import type { BusinessProfile } from "./business.js";
import type { LanguageCode } from "./languages.js";
import { PHRASES } from "./phrases.js";

export interface SpokenLine {
  text: string;
  lang: LanguageCode;
}

/** The fixed first words of every call, then an invitation in each other language. */
export function openingLines(profile: BusinessProfile): SpokenLine[] {
  const [first = "en", ...others] = profile.languages;
  const opening = PHRASES[first].opening(profile.name, profile.ownerName);
  return [
    { text: opening, lang: first },
    ...others.map((lang) => ({ text: PHRASES[lang].invite, lang })),
  ];
}
