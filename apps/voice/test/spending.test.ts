import { PracticeSession } from "@pickup/core";
import { afterEach, describe, expect, it } from "vitest";
import type { WebSocket } from "ws";
import { costOf, LIVE_MODEL, worstCost, WRITING_MODEL } from "../src/brain/claude/cost.js";
import { parseInbound } from "../src/call/messages.js";
import { newCall } from "../src/call/record.js";
import { loadConfig } from "../src/config.js";
import { DailyLimits } from "../src/limits/daily.js";
import { MemoryStore } from "../src/store/memory.js";
import { today } from "../src/store/store.js";
import { testApp, type TestApp } from "./app-helpers.js";
import { ask, claude, collect, cutOff, turn, unfinished, usage, written } from "./claude-helpers.js";
import { business, FakeModel, OWNER, profile, startLine, waitFor } from "./helpers.js";

const hello = () => ask([turn("caller", "hi")]);
const MILLION = 1_000_000;

describe("the daily model budget", () => {
  it("counts an answer that was cut off before it could be read", async () => {
    const { brain, spent } = claude([cutOff('{"name": "Asha Carp')]);
    await expect(brain.draftProfile("I'm a carpenter in Pune")).rejects.toThrow();
    expect(await spent()).toBeCloseTo(costOf(WRITING_MODEL, usage), 8);
  });

  it("counts an interrupted reply as if it had been finished", async () => {
    const { brain, spent } = claude([unfinished("One. Two.")]);
    const controller = new AbortController();
    for await (const _event of brain.reply(ask([turn("caller", "hi")], { signal: controller.signal }))) controller.abort();
    // 1,000 tokens in, and all 500 we allow it to say.
    expect(await spent()).toBeCloseTo((1_000 * 0.1 + 500 * 0.5) / MILLION, 8);
  });

  it("keeps the whole reservation when we never learn what a request cost", async () => {
    const { brain, sent, spent } = claude([]);
    await expect(collect(brain.reply(hello()))).rejects.toThrow();
    expect(await spent()).toBeCloseTo(worstCost(sent[0] as { model: string; max_tokens: number }), 4);
  });

  it("can't be passed by requests sent together", async () => {
    const { brain, sent } = claude([], { CAP_MODEL_USD_PER_DAY: "0.2" });
    const all = await Promise.allSettled(Array.from({ length: 10 }, () => brain.draftProfile("I'm a carpenter in Pune")));
    expect(all.every((result) => result.status === "rejected")).toBe(true);
    expect(sent.length).toBeGreaterThan(0);
    expect(sent.reduce((total, request) => total + worstCost(request as { model: string; max_tokens: number }), 0)).toBeLessThanOrEqual(0.2);
  });

  it("pays for every try, not only the last", async () => {
    const notes = {
      callerName: null, job: null, area: null, urgency: "unknown", callbackTime: null, headline: "A call", text: "A call.",
      jobForCaller: "your door", translations: [],
    };
    const { brain, sent, spent } = claude([new Response("overloaded", { status: 529 }), written(notes)]);
    const call = newCall({ business: business(), channel: "practice", brain: "claude", now: new Date() });
    await brain.summarise(profile(), { ...call, transcript: [turn("caller", "My door broke")] });
    expect(sent).toHaveLength(2);
    const [first] = sent as { model: string; max_tokens: number }[];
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
    await (await limits.reserveModel(1)).settle(Number.NaN);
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
  const practise = ({ api }: TestApp, who = OWNER) => api("POST", "/api/practice", { businessId: "demo" }, who);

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

  it("are limited to ten overall", async () => {
    const line = await start();
    for (let number = 0; number < 10; number += 1) await join(line, (await practise(line, owner(number))).body);
    expect((await practise(line, owner(99))).body.error.code).toBe("practice_busy");
  });
});
