import type { LanguageCode } from "@pickup/core";

/** Something the caller said. Until it's final, later versions replace it. */
export interface Heard {
  text: string;
  isFinal: boolean;
  /** Null when it couldn't tell. */
  lang: LanguageCode | null;
}

export interface Listener {
  /** Takes 16-bit mono sound at SAMPLE_RATE. */
  hear(sound: Buffer): void;
  /** Passes on whatever was still being worked out, then closes. */
  stop(): void;
}

export interface ListenHandlers {
  onHeard(heard: Heard): void;
  /** Called once, however it ends. The problem is for the logs. */
  onClosed(problem: string | null): void;
}

export const SAMPLE_RATE = 16_000;

/** The service answered no, so nothing was spoken and nothing is owed. */
export class SpeechRefused extends Error {}

/** A voice and ears for practice calls in the browser. Phone calls get theirs from Twilio. */
export interface Speech {
  speaks(lang: LanguageCode): boolean;
  /** One sentence, as an mp3. */
  speak(text: string, lang: LanguageCode): Promise<Buffer>;
  listen(languages: readonly LanguageCode[], handlers: ListenHandlers): Listener;
}
