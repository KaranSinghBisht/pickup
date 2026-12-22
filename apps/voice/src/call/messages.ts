import type { LanguageCode, RuleFiring } from "@pickup/core";
import { z } from "zod";

/** Longer than anyone speaks before a pause. */
const MAX_CHARACTERS = 2_000;
const words = z.string().transform((text) => text.slice(0, MAX_CHARACTERS));

/** What Conversation Relay (or the practice page, which copies it) sends us. */
export const InboundMessage = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("setup"),
    callSid: z.string().optional(),
    customParameters: z.record(z.string(), z.string()).optional(),
  }),
  z.object({
    type: z.literal("prompt"),
    voicePrompt: words,
    lang: z.string().optional(),
    last: z.boolean().default(true),
  }),
  z.object({ type: z.literal("interrupt"), utteranceUntilInterrupt: words.default("") }),
  z.object({ type: z.literal("error"), description: z.string().default("") }),
  z.object({ type: z.literal("dtmf") }),
  z.object({ type: z.literal("info") }),
]);
export type InboundMessage = z.infer<typeof InboundMessage>;

/** What a call sends out. Each connection turns this into its own format. */
export type CallEvent =
  | { type: "text"; token: string; last: boolean; lang: LanguageCode; interruptible: boolean }
  | { type: "end" }
  | { type: "rule"; firing: RuleFiring }
  | { type: "language"; language: LanguageCode }
  | { type: "problem"; message: string };

export interface Wire {
  send(event: CallEvent): void;
}

/** Reads one socket frame, or null when it isn't a message we know. */
export function parseInbound(frame: string): InboundMessage | null {
  try {
    const parsed = InboundMessage.safeParse(JSON.parse(frame));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
