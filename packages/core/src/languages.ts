import { z } from "zod";

export const LANGUAGE_CODES = ["en", "hi", "es"] as const;
export const LanguageCode = z.enum(LANGUAGE_CODES);
export type LanguageCode = z.infer<typeof LanguageCode>;

export interface LanguageInfo {
  code: LanguageCode;
  /** Name in English. */
  label: string;
  /** Name in the language itself. */
  native: string;
  /** Tag used for speech, dates and Conversation Relay. */
  locale: string;
}

export const LANGUAGES: Record<LanguageCode, LanguageInfo> = {
  en: { code: "en", label: "English", native: "English", locale: "en-US" },
  hi: { code: "hi", label: "Hindi", native: "हिन्दी", locale: "hi-IN" },
  es: { code: "es", label: "Spanish", native: "Español", locale: "es-US" },
};

/** Turns a BCP-47 tag such as "es-MX" into a language we support, or null. */
export function toLanguageCode(tag: string | null | undefined): LanguageCode | null {
  const primary = tag?.toLowerCase().split(/[-_]/)[0];
  const match = LANGUAGE_CODES.find((code) => code === primary);
  return match ?? null;
}
