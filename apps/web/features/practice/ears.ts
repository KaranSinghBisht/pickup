import type { LanguageCode } from "@pickup/core";

export interface EarHandlers {
  onPartial(text: string): void;
  /** A whole turn. The language is null when it wasn't detected. */
  onFinal(text: string, lang: LanguageCode | null): void;
  /** Listening has stopped, with a reason if it wasn't on purpose. */
  onStop(problem: string | null): void;
}

/** Starts listening. Returns a function that stops it. */
export type Listen = (handlers: EarHandlers) => () => void;
