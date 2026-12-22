import type Anthropic from "@anthropic-ai/sdk";
import type { ReplyEvent, ReplyRequest } from "../brain.js";
import { LIVE_MODEL } from "./cost.js";
import { toMessages } from "./messages.js";
import { callbackPrompt, intakePrompt } from "./prompt.js";

const FIRST_WORD_MS = 6_000;
const MAX_TOKENS = 500;

const END_CALL: Anthropic.Tool = {
  name: "end_call",
  description: "Hang up after your goodbye. Use it only in a reply that says goodbye.",
  strict: true,
  input_schema: { type: "object", properties: {}, required: [], additionalProperties: false },
};

export type RecordUsage = (model: string, usage: Anthropic.Usage) => Promise<void>;

function requestFor({ profile, history, callback }: ReplyRequest) {
  const system = callback ? callbackPrompt(profile, callback) : intakePrompt(profile);
  return {
    model: LIVE_MODEL,
    max_tokens: MAX_TOKENS,
    // Every word waits on the caller's silence, so this route skips thinking.
    thinking: { type: "disabled" as const },
    output_config: { effort: "low" as const },
    cache_control: { type: "ephemeral" as const },
    system: [{ type: "text" as const, text: system, cache_control: { type: "ephemeral" as const } }],
    ...(callback ? {} : { tools: [END_CALL] }),
    messages: toMessages(history, profile.languages[0] ?? "en"),
  };
}

function endsCall(message: Anthropic.Message): boolean {
  return (
    message.stop_reason === "tool_use" &&
    message.content.some((block) => block.type === "tool_use" && block.name === END_CALL.name)
  );
}

/** Streams one spoken reply. Throws if Claude fails or is too slow, so the script can take over. */
export async function* streamReply(
  client: Anthropic,
  request: ReplyRequest,
  record: RecordUsage,
): AsyncIterable<ReplyEvent> {
  const tooSlow = new AbortController();
  const timer = setTimeout(() => tooSlow.abort(), FIRST_WORD_MS);
  const stream = client.messages.stream(requestFor(request), {
    signal: AbortSignal.any([request.signal, tooSlow.signal]),
    maxRetries: 0,
  });
  // Kept from the events, because an interrupted reply still costs money.
  let usage: Anthropic.Usage | null = null;
  try {
    for await (const event of stream) {
      if (event.type === "message_start") usage = event.message.usage;
      if (event.type === "message_delta" && usage) usage = { ...usage, output_tokens: event.usage.output_tokens };
      if (event.type !== "content_block_delta" || event.delta.type !== "text_delta") continue;
      clearTimeout(timer);
      yield { type: "text", token: event.delta.text };
    }
    const message = await stream.finalMessage();
    if (message.stop_reason === "refusal") throw new Error("Claude declined to reply");
    if (endsCall(message)) yield { type: "end_call" };
  } catch (error) {
    if (request.signal.aborted) return;
    if (tooSlow.signal.aborted) throw new Error("Claude took too long to start", { cause: error });
    throw error;
  } finally {
    clearTimeout(timer);
    if (usage) await record(LIVE_MODEL, usage);
  }
}
