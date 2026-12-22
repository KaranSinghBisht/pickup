import type Anthropic from "@anthropic-ai/sdk";
import type { Reserve } from "../../limits/daily.js";
import type { ReplyEvent, ReplyRequest } from "../brain.js";
import { costOf, LIVE_MODEL, wasTurnedAway, worstCost } from "./cost.js";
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

function requestFor({ profile, history, knowsNumber, callback }: ReplyRequest) {
  const system = callback ? callbackPrompt(profile, callback) : intakePrompt(profile, knowsNumber);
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
  /** Claude only counts what it said at the end. Until then each byte we received counts as a token, which errs high. */
  private receivedBytes = 0;

  read(event: Anthropic.MessageStreamEvent): void {
    if (event.type === "message_start") this.usage = { ...event.message.usage };
    if (event.type === "message_delta" && this.usage) {
      this.usage.output_tokens = event.usage.output_tokens;
      this.receivedBytes = 0;
    }
    if (event.type !== "content_block_delta") return;
    if (event.delta.type === "text_delta") this.receivedBytes += Buffer.byteLength(event.delta.text);
    if (event.delta.type === "input_json_delta") this.receivedBytes += Buffer.byteLength(event.delta.partial_json);
  }

  get usd(): number | null {
    if (!this.usage) return null;
    const output_tokens = Math.max(this.usage.output_tokens, Math.min(this.receivedBytes, MAX_TOKENS));
    return costOf(LIVE_MODEL, { ...this.usage, output_tokens });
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
  // The caller can speak again while we wait for the money.
  if (request.signal.aborted) return spending.settle(0);
  const cost = new StreamCost();
  let isFree = false;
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
    isFree = wasTurnedAway(error);
    if (request.signal.aborted) return;
    if (tooSlow.signal.aborted) throw new Error("Claude took too long to start", { cause: error });
    throw error;
  } finally {
    clearTimeout(timer);
    await spending.settle(isFree ? 0 : cost.usd);
  }
}
