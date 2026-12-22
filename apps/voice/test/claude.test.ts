import Anthropic from "@anthropic-ai/sdk";
import type { Turn } from "@pickup/core";
import { describe, expect, it } from "vitest";
import type { ReplyEvent, ReplyRequest } from "../src/brain/brain.js";
import { ClaudeBrain } from "../src/brain/claude/claude-brain.js";
import { toDraft } from "../src/brain/claude/draft.js";
import { newCall } from "../src/call/record.js";
import { loadConfig } from "../src/config.js";
import { DailyLimits } from "../src/limits/daily.js";
import { MemoryStore } from "../src/store/memory.js";
import { today } from "../src/store/store.js";
import { business, profile } from "./helpers.js";

type Body = Record<string, any>;
const usage = { input_tokens: 1_000, output_tokens: 100, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
const message = { id: "msg_1", type: "message", role: "assistant", model: "claude-haiku-5-5", stop_sequence: null };

function sse(events: object[]): Response {
  const text = events.map((event) => `event: ${(event as { type: string }).type}\ndata: ${JSON.stringify(event)}\n\n`).join("");
  return new Response(text, { headers: { "content-type": "text/event-stream" } });
}

function spoken(text: string, stop: "end_turn" | "refusal" | "tool_use" = "end_turn"): Response {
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

const written = (value: object, stop = "end_turn") =>
  Response.json({ ...message, model: "claude-sonnet-5-6", content: [{ type: "text", text: JSON.stringify(value) }], stop_reason: stop, usage });

/** The real SDK with its network replaced, so the requests we'd send are checked for real. */
function claude(responses: Response[], env: Record<string, string> = {}) {
  const sent: Body[] = [];
  const store = new MemoryStore();
  const client = new Anthropic({
    apiKey: "test-key",
    fetch: async (_url, init) => {
      sent.push(JSON.parse(String(init?.body)) as Body);
      return responses.shift() ?? new Response("overloaded", { status: 529 });
    },
  });
  const brain = new ClaudeBrain(client, new DailyLimits(store, loadConfig(env).caps));
  return { brain, sent, spent: async () => (await store.usage(today())).modelUsd };
}

const turn = (who: Turn["who"], text: string, lang: Turn["lang"] = "en"): Turn => ({
  id: text, who, text, lang, at: "", source: who === "caller" ? "caller" : "model", interrupted: false, translated: null,
});

const ask = (history: Turn[], change: Partial<ReplyRequest> = {}): ReplyRequest => ({
  profile: profile(), history, lang: "en", callback: null, signal: new AbortController().signal, ...change,
});

async function collect(events: AsyncIterable<ReplyEvent>): Promise<ReplyEvent[]> {
  const all: ReplyEvent[] = [];
  for await (const event of events) all.push(event);
  return all;
}

describe("a live reply", () => {
  it("asks for a fast answer and passes the words on", async () => {
    const { brain, sent, spent } = claude([spoken("Where is the job?")]);
    const events = await collect(brain.reply(ask([turn("agent", "Hi"), turn("caller", "My door broke")])));
    expect(events).toEqual([{ type: "text", token: "Where is the job?" }]);
    expect(sent[0]).toMatchObject({
      model: "claude-haiku-5-5", stream: true, thinking: { type: "disabled" }, output_config: { effort: "low" },
      tools: [{ name: "end_call", strict: true }],
    });
    expect(sent[0]?.messages[0].role).toBe("user");
    // 1,000 tokens in at $0.10 a million, 100 out at $0.50.
    expect(await spent()).toBeCloseTo(0.00015, 8);
  });

  it("notes a change of language without touching the cached start", async () => {
    const { brain, sent } = claude([spoken("a"), spoken("b")]);
    const start = [turn("agent", "Hi"), turn("caller", "My door broke")];
    await collect(brain.reply(ask(start)));
    await collect(brain.reply(ask([...start, turn("agent", "Where?"), turn("caller", "पुणे में", "hi")], { lang: "hi" })));
    expect(sent[1]?.system).toEqual(sent[0]?.system);
    expect(sent[1]?.messages.slice(0, 3)).toEqual(sent[0]?.messages);
    expect(sent[1]?.messages.at(-1)).toMatchObject({ role: "system", content: expect.stringContaining("Hindi") });
  });

  it("hangs up only when the model asks to", async () => {
    const { brain } = claude([spoken("Goodbye.", "tool_use")]);
    expect((await collect(brain.reply(ask([turn("caller", "bye")])))).at(-1)).toEqual({ type: "end_call" });
  });

  it("fails loudly so the script can take over", async () => {
    const { brain } = claude([spoken("", "refusal")]);
    await expect(collect(brain.reply(ask([turn("caller", "hi")])))).rejects.toThrow("declined");
    await expect(collect(brain.reply(ask([turn("caller", "hi")])))).rejects.toThrow();
  });

  it("stops quietly, and still counts the cost, when the caller interrupts", async () => {
    const { brain, spent } = claude([spoken("One. Two.")]);
    const controller = new AbortController();
    for await (const event of brain.reply(ask([turn("caller", "hi")], { signal: controller.signal }))) {
      expect(event.type).toBe("text");
      controller.abort();
    }
    expect(await spent()).toBeGreaterThan(0);
  });

  it("isn't asked at all once today's budget is gone", async () => {
    const { brain, sent } = claude([spoken("a"), spoken("b")], { CAP_MODEL_USD_PER_DAY: "0.0001" });
    await collect(brain.reply(ask([turn("caller", "hi")])));
    await expect(collect(brain.reply(ask([turn("caller", "hi")])))).rejects.toThrow("budget");
    expect(sent).toHaveLength(1);
  });
});

describe("drafting", () => {
  const raw = {
    ...profile(), assumptions: ["Check the hours"], timezone: "India/Pune", currency: "rupees",
    services: [{ name: "Visit", price: 300, priceNote: "per visit" }, { name: "New door", price: 5_000, priceNote: "" }],
  };

  it("drops prices the owner never gave and repairs bad fields", () => {
    const { profile: draft } = toDraft(raw, "I'm a carpenter in Pune, ₹300 a visit");
    expect(draft.services.map((service) => service.price)).toEqual([300, null]);
    expect(draft).toMatchObject({ timezone: "Asia/Kolkata", currency: "INR" });
  });

  it("uses the writing model with a schema", async () => {
    const { voice: _voice, ...answer } = raw;
    const { brain, sent, spent } = claude([written(answer)]);
    expect((await brain.draftProfile("I'm a carpenter in Pune, ₹300 a visit")).assumptions).toEqual(["Check the hours"]);
    expect(sent[0]).toMatchObject({ model: "claude-sonnet-5-6", output_config: { format: { type: "json_schema" } } });
    expect(await spent()).toBeCloseTo(0.003, 6);
  });

  it("rejects a cut-off answer", async () => {
    const { brain } = claude([written({}, "max_tokens")]);
    await expect(brain.draftProfile("I'm a carpenter in Pune")).rejects.toThrow();
  });
});

describe("writing up a call", () => {
  it("translates only what needs it and trusts the danger rule", async () => {
    const answer = {
      callerName: "Ravi", job: "Gas leak", area: "Pune", urgency: "flexible", callbackTime: null, headline: "Ravi: gas leak",
      text: "Ravi smells gas.", jobForCaller: "गैस लीक",
      translations: [{ id: "गैस की बदबू आ रही है", text: "I can smell gas" }, { id: "Hi", text: "Hi" }, { id: "made-up", text: "x" }],
    };
    const { brain, sent } = claude([written(answer)]);
    const call = newCall({ business: business(), channel: "practice", brain: "claude", now: new Date() });
    const transcript = [turn("agent", "Hi"), turn("caller", "गैस की बदबू आ रही है", "hi")];
    const notes = await brain.summarise(profile(), { ...call, callerLanguage: "hi", emergency: "gas", transcript });
    expect(notes.lead).toMatchObject({ callerName: "Ravi", urgency: "emergency" });
    expect(notes.summary.lang).toBe("en");
    expect(notes.translations).toEqual({ "गैस की बदबू आ रही है": "I can smell gas" });
    expect(sent[0]?.messages[0].content).toContain('translate="yes"');
  });
});

describe("reading the customer's answer", () => {
  it("returns the model's reading", async () => {
    const { brain, sent } = claude([written({ outcome: "cannot_make_it", isQuestion: false })]);
    const plan = { decision: "accept" as const, spokenPlan: "Asha will come on Tuesday.", job: "door" };
    expect(await brain.readCallbackReply(plan, "Tuesday is bad")).toEqual({ outcome: "cannot_make_it", isQuestion: false });
    expect(sent[0]).toMatchObject({ model: "claude-haiku-5-5", thinking: { type: "disabled" } });
  });
});
