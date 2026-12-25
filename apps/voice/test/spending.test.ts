import { PracticeSession } from "@pickup/core";
import { afterEach, describe, expect, it } from "vitest";
import type { WebSocket } from "ws";
import { costOf, LIVE_MODEL, worstCost, WRITING_MODEL } from "../src/brain/claude/cost.js";
import type { ReplyEvent, ReplyRequest } from "../src/brain/brain.js";
import { ScriptBrain } from "../src/brain/script/script-brain.js";
import { parseInbound } from "../src/call/messages.js";
import { newCall } from "../src/call/record.js";
import { loadConfig } from "../src/config.js";
import { DailyLimits } from "../src/limits/daily.js";
import { MemoryStore } from "../src/store/memory.js";
import { today } from "../src/store/store.js";
import { testApp, type TestApp } from "./app-helpers.js";
import { ask, claude, collect, cutOff, spoken, turn, unfinished, usage, written } from "./claude-helpers.js";
import { business, FakeModel, OWNER, profile, startLine, waitFor } from "./helpers.js";

const hello = () => ask([turn("caller", "hi")]);
const MILLION = 1_000_000;
type Sent = { model: string; max_tokens: number };
const dropped = () => new Error("The connection dropped");
const notes = {
  callerName: null, job: null, area: null, urgency: "unknown", callbackTime: null, headline: "A call", text: "A call.",
  jobForCaller: "your door", translations: [],
};
const heard = (channel: "phone" | "practice" = "practice") => ({
  ...newCall({ business: business(), channel, brain: "claude", now: new Date() }), transcript: [turn("caller", "My door broke")],
});

describe("the daily model budget", () => {
  it("counts an answer that was cut off before it could be read", async () => {
    const { brain, spent } = claude([cutOff('{"name": "Asha Carp')]);
    await expect(brain.draftProfile("I'm a carpenter in Pune")).rejects.toThrow();
    expect(await spent()).toBeCloseTo(costOf(WRITING_MODEL, usage), 8);
  });

  it("counts an interrupted reply's prompt, and only the words that reached us", async () => {
    const { brain, spent } = claude([unfinished("One. Two.")]);
    const controller = new AbortController();
    for await (const _event of brain.reply(ask([turn("caller", "hi")], { signal: controller.signal }))) controller.abort();
    // 1,000 tokens in. "One. Two." is nine letters, and no token is shorter than one.
    expect(await spent()).toBeCloseTo((1_000 * 0.1 + 9 * 0.5) / MILLION, 9);
  });

  it("keeps the whole reservation when we never learn what a request cost", async () => {
    const { brain, sent, spent } = claude([dropped()]);
    await expect(collect(brain.reply(hello()))).rejects.toThrow();
    expect(await spent()).toBeCloseTo(worstCost(sent[0] as Sent), 5);
  });

  it.each([400, 401, 429, 500, 529])("gives everything back when the API answers %i, because no message was made", async (status) => {
    const failing = () => Array.from({ length: 8 }, () => new Response("no", { status }));
    const { brain, sent, spent } = claude(failing());
    await expect(collect(brain.reply(hello()))).rejects.toThrow();
    await expect(brain.draftProfile("I'm a carpenter in Pune")).rejects.toThrow();
    await expect(brain.summarise(profile(), heard())).rejects.toThrow();
    expect(sent.length).toBeGreaterThanOrEqual(4);
    expect(await spent()).toBeCloseTo(0, 10);
  });

  it("sends nothing when the caller has already spoken again", async () => {
    const { brain, sent, spent } = claude([]);
    await collect(brain.reply(ask([turn("caller", "hi")], { signal: AbortSignal.abort() })));
    expect(sent).toEqual([]);
    expect(await spent()).toBeCloseTo(0, 10);
  });

  it("doesn't reserve more for words that need escaping", () => {
    const about = (words: string) => worstCost({ model: LIVE_MODEL, max_tokens: 500, messages: [{ role: "user", content: words }] } as Sent);
    expect(about('"\\\n\u0001'.repeat(500))).toBeCloseTo(about("door".repeat(500)), 10);
  });

  it("can't be passed by requests sent together", async () => {
    const { brain, sent } = claude([], { CAP_MODEL_USD_PER_DAY: "0.2" });
    const all = await Promise.allSettled(Array.from({ length: 10 }, () => brain.draftProfile("I'm a carpenter in Pune")));
    expect(all.every((result) => result.status === "rejected")).toBe(true);
    expect(sent.length).toBeGreaterThan(0);
    expect(sent.reduce((total, request) => total + worstCost(request as Sent), 0)).toBeLessThanOrEqual(0.2);
  });

  it("holds a short call's money for its notes, and a long one's only when it needs translating", async () => {
    const { brain, sent } = claude([written(notes), written(notes), written(notes)]);
    const long = Array.from({ length: 60 }, () => turn("caller", "The tap in my kitchen has been dripping since Monday morning."));
    await brain.summarise(profile(), { ...heard(), transcript: long });
    await brain.summarise(profile({ ownerLanguage: "hi" }), { ...heard(), transcript: long.slice(0, 4) });
    await brain.summarise(profile({ ownerLanguage: "hi" }), { ...heard(), transcript: [...long, ...long, ...long] });
    const [plain, short, translated] = (sent as Sent[]).map((request) => request.max_tokens);
    expect(plain).toBe(4_000);
    expect(short).toBeGreaterThan(4_000 + 4 * 61);
    expect(short).toBeLessThan(5_000);
    expect(translated).toBe(16_000);
  });

  it("pays for every try, not only the last", async () => {
    const { brain, sent, spent } = claude([dropped(), written(notes)]);
    await brain.summarise(profile(), heard());
    expect(sent).toHaveLength(2);
    const [first] = sent as Sent[];
    if (!first) throw new Error("Nothing was sent");
    expect(await spent()).toBeCloseTo(worstCost(first) + costOf(WRITING_MODEL, usage), 6);
  });

  it("never hands a request to a model whose price we don't know", async () => {
    const { brain, sent } = claude([]);
    await expect(brain.draftProfile("I'm a carpenter in Pune")).rejects.toThrow();
    expect(sent[0]).not.toHaveProperty("fallbacks");
  });

  it("isn't undone by a cost that isn't a number", async () => {
    const store = new MemoryStore();
    const limits = new DailyLimits(store, loadConfig({}).caps);
    await (await limits.reserveModel(1, "phone")).settle(Number.NaN);
    expect((await store.usage(today())).modelUsd).toBe(1);
  });

  it("reserves at least what any request can cost", () => {
    const hindi = "रसोई का नल टपक रहा है। ".repeat(200);
    const request = { model: LIVE_MODEL, max_tokens: 500, messages: [{ role: "user", content: hindi }] };
    // No tokeniser makes more tokens than there are bytes.
    const everyByteAToken = { ...usage, input_tokens: Buffer.byteLength(hindi), output_tokens: 500 };
    expect(worstCost(request)).toBeGreaterThan(costOf(LIVE_MODEL, everyByteAToken));
  });

  it("charges Haiku's higher price for very long prompts", () => {
    expect(costOf(LIVE_MODEL, { ...usage, input_tokens: 200_000, output_tokens: 0 })).toBeCloseTo(0.1, 6);
  });
});

describe("the third of the model budget kept for phone callers", () => {
  it.each(["practice", "browser"] as const)("can't be reserved for %s calls", async (channel) => {
    const limits = new DailyLimits(new MemoryStore(), loadConfig({ CAP_MODEL_USD_PER_DAY: "3" }).caps);
    await limits.reserveModel(2, channel);
    await expect(limits.reserveModel(0.01, channel)).rejects.toThrow("budget");
    await limits.reserveModel(0.99, "phone");
    await expect(limits.reserveModel(0.02, "phone")).rejects.toThrow("budget");
  });

  it("keeps phone calls on the model after drafts and practice calls have run out", async () => {
    const { brain, sent, spent } = claude([dropped(), dropped(), dropped(), spoken("Hello."), written(notes), written({ outcome: "agreed", isQuestion: false })], {
      CAP_MODEL_USD_PER_DAY: "0.18",
    });
    // Three lost write-ups of about $0.05 each are more than two thirds of $0.18.
    await expect(brain.summarise(profile(), heard())).rejects.toThrow();
    await expect(brain.summarise(profile(), heard("phone"))).rejects.toThrow();
    expect(await spent()).toBeGreaterThan(0.12);
    const before = sent.length;
    const plan = { decision: "accept" as const, when: null, spokenPlan: "Asha will call.", job: "door" };
    await expect(brain.draftProfile("I'm a carpenter in Pune")).rejects.toThrow("budget");
    await expect(collect(brain.reply(ask([turn("caller", "hi")], { channel: "practice" })))).rejects.toThrow("budget");
    await expect(brain.readCallbackReply({ ...plan, channel: "practice" }, "yes")).rejects.toThrow("budget");
    expect(sent).toHaveLength(before);
    expect(await collect(brain.reply(hello()))).toEqual([{ type: "text", token: "Hello." }]);
  });
});

describe("a caller who keeps talking over us", () => {
  it("is passed to the script once 20 replies were cut off before a word came", async () => {
    const silent = async function* ({ signal }: ReplyRequest): AsyncIterable<ReplyEvent> {
      await new Promise<void>((resolve) => signal.addEventListener("abort", () => resolve()));
    };
    const model = new FakeModel(Array.from({ length: 100 }, () => silent));
    const line = await startLine({ brain: model });
    for (let count = 0; count < 40; count += 1) {
      void line.say(`My door is broken ${count}`);
      await new Promise((resolve) => setTimeout(resolve, 1));
    }
    await line.say("Are you there?");
    expect(model.requests).toHaveLength(20);
    expect((await line.record()).transcript.at(-1)).toMatchObject({ who: "agent", source: "script" });
  });

  it("still gets answers when the script was speaking all along", async () => {
    class SlowScript extends ScriptBrain {
      override async *reply(request: ReplyRequest): AsyncIterable<ReplyEvent> {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 50);
          request.signal.addEventListener("abort", () => resolve());
        });
        yield* super.reply(request);
      }
    }
    const script = new SlowScript();
    const line = await startLine({ brain: script, backup: script });
    for (let count = 0; count < 30; count += 1) {
      void line.say(`My door is broken ${count}`);
      await new Promise((resolve) => setTimeout(resolve, 1));
    }
    await line.say("Are you there?");
    expect(line.events.filter(({ type }) => type === "problem")).toEqual([]);
    expect((await line.record()).transcript.at(-1)).toMatchObject({ who: "agent", source: "script" });
  });
});

describe("how much one call can say", () => {
  it("ends politely once the call holds more than we'd pay to reread", async () => {
    const model = new FakeModel([]);
    const line = await startLine({ brain: model });
    for (let count = 0; count < 12; count += 1) await line.say(`${"my door is broken ".repeat(110)}${count}`);
    await waitFor(async () => (await line.record()).status === "ready");
    const call = await line.record();
    expect(call.endReason).toBe("time_limit");
    expect(line.spoken()).toContain("We're out of time on this call");
    const longest = Math.max(...model.requests.map(({ history }) => history.reduce((total, said) => total + said.text.length, 0)));
    expect(longest).toBeLessThan(20_000);
  });

  it("ends after far more turns than a real call has", async () => {
    const model = new FakeModel([]);
    const line = await startLine({ brain: model });
    for (let count = 0; count < 130; count += 1) await line.say("a");
    expect(model.requests.length).toBeLessThanOrEqual(100);
    await waitFor(async () => (await line.record()).endReason === "time_limit");
  });

  it("doesn't let an interruption write long words into our side of the call", async () => {
    const line = await startLine();
    const interrupt = parseInbound(JSON.stringify({ type: "interrupt", utteranceUntilInterrupt: "x".repeat(16_000) }));
    if (!interrupt) throw new Error("Not a message we know");
    await line.session.receive(interrupt);
    await line.say("My door is broken");
    expect((await line.record()).transcript.every((said) => said.text.length <= 2_000)).toBe(true);
  });
});

describe("practice calls at the same time", () => {
  let current: TestApp | null = null;
  const sockets: WebSocket[] = [];
  afterEach(async () => {
    for (const socket of sockets.splice(0)) socket.terminate();
    await current?.app.close();
    current = null;
  });
  const start = async () => (current = await testApp());
  const owner = (number: number) => `${String(number).padStart(8, "0")}-1111-4111-8111-111111111111`;
  const address = (number: number) => `203.0.113.${number}`;
  const practise = ({ api }: TestApp, who = OWNER, ip?: string) => api("POST", "/api/practice", { businessId: "demo" }, who, ip);

  async function join({ app }: TestApp, body: unknown) {
    const url = new URL(PracticeSession.parse(body).url);
    const socket = await app.injectWS(`${url.pathname}${url.search}`);
    sockets.push(socket);
    return socket;
  }

  it("are limited to two for one visitor, until one ends", async () => {
    const line = await start();
    const first = await join(line, (await practise(line)).body);
    await join(line, (await practise(line)).body);
    expect(await practise(line)).toMatchObject({ status: 429, body: { error: { code: "practice_busy" } } });
    expect((await practise(line, owner(1))).status).toBe(200);
    first.terminate();
    await waitFor(async () => (await practise(line)).status === 200);
  });

  it("can't be stockpiled as links and opened together", async () => {
    const line = await start();
    const links = [await practise(line), await practise(line), await practise(line)];
    await join(line, links[0]?.body);
    await join(line, links[1]?.body);
    const third = await join(line, links[2]?.body);
    await waitFor(() => third.readyState === third.CLOSED);
    expect(sockets.map((socket) => socket.readyState === socket.OPEN)).toEqual([true, true, false]);
  });

  it("are limited to 24 overall", async () => {
    const line = await start();
    for (let number = 0; number < 24; number += 1) await join(line, (await practise(line, owner(number), address(number))).body);
    expect((await practise(line, owner(99), address(99))).body.error.code).toBe("practice_busy");
  });

  it("run out for one address in a day, with room for an office full of people first", async () => {
    const line = await start();
    for (let number = 0; number < 60; number += 1) expect((await practise(line, owner(number), address(1))).status).toBe(200);
    expect(await practise(line, owner(60), address(1))).toMatchObject({ status: 429, body: { error: { message: expect.stringContaining("tomorrow") } } });
    expect((await line.api("POST", "/api/draft", { description: "I'm a carpenter in Pune" }, owner(61), address(1))).status).toBe(429);
    expect((await practise(line, owner(60), address(2))).status).toBe(200);
  });

  it("are limited to four for one address, however many visitors it claims to be", async () => {
    const line = await start();
    const links = [];
    for (let number = 0; number < 6; number += 1) links.push((await practise(line, owner(number), address(1))).body);
    for (const link of links) await join(line, link);
    await waitFor(() => sockets.filter((socket) => socket.readyState === socket.CLOSED).length === 2);
    expect(sockets.map((socket) => socket.readyState === socket.OPEN)).toEqual([true, true, true, true, false, false]);
    expect((await practise(line, owner(7), address(1))).body.error.code).toBe("practice_busy");
    expect((await practise(line, owner(7), address(2))).status).toBe(200);
    sockets[0]?.terminate();
    await waitFor(async () => (await practise(line, owner(7), address(1))).status === 200);
  });
});
