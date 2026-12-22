import Anthropic from "@anthropic-ai/sdk";
import type { Turn } from "@pickup/core";
import type { ReplyEvent, ReplyRequest } from "../src/brain/brain.js";
import { ClaudeBrain } from "../src/brain/claude/claude-brain.js";
import { loadConfig } from "../src/config.js";
import { DailyLimits } from "../src/limits/daily.js";
import { MemoryStore } from "../src/store/memory.js";
import { today } from "../src/store/store.js";
import { profile } from "./helpers.js";

type Body = Record<string, any>;
export const usage = { input_tokens: 1_000, output_tokens: 100, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
const message = { id: "msg_1", type: "message", role: "assistant", model: "claude-haiku-5-5", stop_sequence: null };

function sse(events: object[]): Response {
  const text = events.map((event) => `event: ${(event as { type: string }).type}\ndata: ${JSON.stringify(event)}\n\n`).join("");
  return new Response(text, { headers: { "content-type": "text/event-stream" } });
}

export function spoken(text: string, stop: "end_turn" | "refusal" | "tool_use" = "end_turn"): Response {
  const tool = { type: "tool_use", id: "toolu_1", name: "end_call", input: {} };
  return sse([
    { type: "message_start", message: { ...message, content: [], stop_reason: null, usage: { ...usage, output_tokens: 1 } } },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    { type: "content_block_delta", index: 0, delta: { type: "text_delta", text } },
    { type: "content_block_stop", index: 0 },
    ...(stop === "tool_use"
      ? [{ type: "content_block_start", index: 1, content_block: tool }, { type: "content_block_stop", index: 1 }]
      : []),
    { type: "message_delta", delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 100 } },
    { type: "message_stop" },
  ]);
}

/** Starts a reply and then goes quiet, the way one looks when the caller talks over it. */
export function unfinished(text: string): Response {
  const events = [
    { type: "message_start", message: { ...message, content: [], stop_reason: null, usage: { ...usage, output_tokens: 1 } } },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    { type: "content_block_delta", index: 0, delta: { type: "text_delta", text } },
  ];
  const start = events.map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join("");
  const body = new ReadableStream({ start: (controller) => controller.enqueue(new TextEncoder().encode(start)) });
  return new Response(body, { headers: { "content-type": "text/event-stream" } });
}

export const written = (value: object, stop = "end_turn") =>
  Response.json({ ...message, model: "claude-sonnet-5-6", content: [{ type: "text", text: JSON.stringify(value) }], stop_reason: stop, usage });

/** The real SDK with its network replaced, so the requests we'd send are checked for real. An Error is a dropped connection. */
export function claude(responses: (Response | Error)[], env: Record<string, string> = {}) {
  const sent: Body[] = [];
  const store = new MemoryStore();
  const client = new Anthropic({
    apiKey: "test-key",
    fetch: async (_url, init) => {
      sent.push(JSON.parse(String(init?.body)) as Body);
      const next = responses.shift() ?? new Response("overloaded", { status: 529 });
      if (next instanceof Error) throw next;
      return next;
    },
  });
  const brain = new ClaudeBrain(client, new DailyLimits(store, loadConfig(env).caps));
  return { brain, sent, spent: async () => (await store.usage(today())).modelUsd };
}

export const turn = (who: Turn["who"], text: string, lang: Turn["lang"] = "en"): Turn => ({
  id: text, who, text, lang, at: "", source: who === "caller" ? "caller" : "model", interrupted: false, translated: null,
});

export const ask = (history: Turn[], change: Partial<ReplyRequest> = {}): ReplyRequest => ({
  profile: profile(), history, lang: "en", channel: "phone", knowsNumber: true, callback: null, signal: new AbortController().signal, ...change,
});

export async function collect(events: AsyncIterable<ReplyEvent>): Promise<ReplyEvent[]> {
  const all: ReplyEvent[] = [];
  for await (const event of events) all.push(event);
  return all;
}

/** An answer the model ran out of room to finish, so it isn't valid JSON. */
export const cutOff = (text: string) =>
  Response.json({ ...message, model: "claude-sonnet-5-6", content: [{ type: "text", text }], stop_reason: "max_tokens", usage });
