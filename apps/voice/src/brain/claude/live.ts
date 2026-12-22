import type Anthropic from "@anthropic-ai/sdk";
import type { Reserve } from "../../limits/daily.js";
import type { ReplyEvent, ReplyRequest } from "../brain.js";
import { costOf, LIVE_MODEL, worstCost } from "./cost.js";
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

/** What a stream has told us it cost, or null before it has said anything. */
class StreamCost {
  private usage: Anthropic.Usage | null = null;

  read(event: Anthropic.MessageStreamEvent): void {
    // The first event has the prompt's size. What was said is only counted in the last one, so until then assume the most.
    if (event.type === "message_start") this.usage = { ...event.message.usage, output_tokens: MAX_TOKENS };
    if (event.type === "message_delta" && this.usage) this.usage.output_tokens = event.usage.output_tokens;
  }

  get usd(): number | null {
    return this.usage && costOf(LIVE_MODEL, this.usage);
  }
}

/** Streams one spoken reply. Throws if Claude fails or is too slow, so the script can take over. */
export async function* streamReply(
  client: Anthropic,
  request: ReplyRequest,
  reserve: Reserve,
): AsyncIterable<ReplyEvent> {
  const body = requestFor(request);
  const spending = await reserve(worstCost(body));
  const cost = new StreamCost();
  const tooSlow = new AbortController();
  const timer = setTimeout(() => tooSlow.abort(), FIRST_WORD_MS);
  const stream = client.messages.stream(body, {
    signal: AbortSignal.any([request.signal, tooSlow.signal]),
    maxRetries: 0,
  });
  try {
    for await (const event of stream) {
      cost.read(event);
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
    await spending.settle(cost.usd);
  }
}
