import type { BusinessProfile } from "./business.ts";
import type { LanguageCode } from "./languages.ts";
import { PHRASES } from "./phrases.ts";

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
