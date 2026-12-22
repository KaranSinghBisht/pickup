import { LANGUAGE_CODES, toLanguageCode, type LanguageCode } from "@pickup/core";
import { z } from "zod";
import type { Heard } from "./speech.js";

const Word = z.object({ language: z.string().optional() });
const Alternative = z.object({ transcript: z.string(), words: z.array(Word).default([]) });
/** The two messages that matter from Deepgram's live transcription. */
const Message = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("Results"),
    is_final: z.boolean().default(false),
    speech_final: z.boolean().default(false),
    channel: z.object({ alternatives: z.array(Alternative) }),
  }),
  z.object({ type: z.literal("UtteranceEnd") }),
]);

/** Puts one turn of speech together. It arrives in pieces, and each piece is guessed a few times before it's settled. */
export class Turn {
  private settled: string[] = [];
  private words = new Map<LanguageCode, number>();

  /** What the caller has said so far, or null when a message adds nothing. */
  take(message: unknown): Heard | null {
    const parsed = Message.safeParse(message);
    if (!parsed.success) return null;
    if (parsed.data.type === "UtteranceEnd") return this.finish();
    const { is_final, speech_final, channel } = parsed.data;
    const best = channel.alternatives[0];
    const text = best?.transcript.trim() ?? "";
    if (!is_final && !speech_final) return text ? this.heard([...this.settled, text], false) : null;
    if (text) this.settled.push(text);
    for (const { language } of best?.words ?? []) this.count(toLanguageCode(language));
    if (speech_final) return this.finish();
    return text ? this.heard(this.settled, false) : null;
  }

  /** Ends the turn, if anything was said in it. */
  finish(): Heard | null {
    if (this.settled.length === 0) return null;
    const heard = this.heard(this.settled, true);
    this.settled = [];
    this.words.clear();
    return heard;
  }

  private heard(parts: string[], isFinal: boolean): Heard {
    return { text: parts.join(" "), isFinal, lang: this.language() };
  }

  private count(lang: LanguageCode | null): void {
    if (lang) this.words.set(lang, (this.words.get(lang) ?? 0) + 1);
  }

  /** The language most of the words were in. */
  private language(): LanguageCode | null {
    const share = (lang: LanguageCode) => this.words.get(lang) ?? 0;
    const [most] = [...LANGUAGE_CODES].sort((a, b) => share(b) - share(a));
    return most && share(most) > 0 ? most : null;
  }
}
