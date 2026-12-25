import { EventEmitter } from "node:events";
import { PracticeEvent, PracticeSession } from "@pickup/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import WebSocket from "ws";
import type { Spending } from "../src/limits/daily.js";
import { PracticeSound } from "../src/practice/sound.js";
import { costOfListening, costOfSpeaking } from "../src/speech/cost.js";
import { Deepgram } from "../src/speech/deepgram.js";
import { Turn } from "../src/speech/turn.js";
import { today } from "../src/store/store.js";
import { testApp, type TestApp } from "./app-helpers.js";
import { fakeDeepgram, results } from "./fake-deepgram.js";
import { silentLog, waitFor } from "./helpers.js";

const closers: (() => unknown)[] = [];
afterEach(async () => {
  for (const close of closers.splice(0).reverse()) await close();
});

const KEY = "deepgram-key-for-tests";
type Frame = PracticeEvent | string;

/** A practice call on the demo line, keeping text and sound in the order they came. */
async function practise(env: Record<string, string> = {}, before: object[] = []) {
  const deepgram = await fakeDeepgram();
  const line = await testApp(env, { speech: new Deepgram(KEY, deepgram.url) });
  closers.push(deepgram.close, () => line.app.close());
  await line.app.listen({ port: 0, host: "127.0.0.1" });
  const port = (line.app.server.address() as { port: number }).port;
  const { url } = PracticeSession.parse((await line.api("POST", "/api/practice", { businessId: "demo" })).body);
  const socket = new WebSocket(url.replace("127.0.0.1:8787", `127.0.0.1:${port}`), { origin: "http://localhost:3000" });
  const frames: Frame[] = [];
  socket.on("message", (data, isBinary) => frames.push(isBinary ? data.toString() : PracticeEvent.parse(JSON.parse(data.toString()))));
  const closed = new Promise<number>((resolve) => socket.on("close", resolve));
  await new Promise((resolve) => socket.on("open", resolve));
  const send = (message: object) => socket.send(JSON.stringify(message));
  for (const message of [...before, { type: "setup" }]) send(message);
  const events = () => frames.filter((frame) => typeof frame !== "string");
  const sounds = () => frames.filter((frame) => typeof frame === "string");
  const voiced = () => events().flatMap((event) => (event.type === "text" && event.voiced ? [event.token.trim()] : []));
  const say = (voicePrompt: string, lang = "en-US") => send({ type: "prompt", voicePrompt, lang, last: true });
  return { deepgram, line, socket, frames, events, sounds, voiced, send, say, closed };
}
const spent = async (line: TestApp) => (await line.store.usage(today())).modelUsd;

describe("the agent's voice in a practice call", () => {
  it("follows each sentence with its sound, in order", async () => {
    const { deepgram, sounds, voiced, events } = await practise();
    await waitFor(() => voiced().length >= 2 && sounds().length === voiced().length);
    expect(sounds()).toEqual(voiced().map((text) => `sound of ${text}`));
    const [first] = deepgram.spoken;
    expect(first?.authorization).toBe(`Token ${KEY}`);
    expect(Object.fromEntries(first?.url.searchParams ?? [])).toEqual({ model: "aura-2-thalia-en", encoding: "mp3", mip_opt_out: "true" });
    // Deepgram has no Hindi voice, so the page is left to speak those itself.
    const hindi = events().filter((event) => event.type === "text" && event.lang === "hi");
    expect(hindi.length).toBeGreaterThan(0);
    expect(hindi.every((event) => event.type === "text" && !event.voiced)).toBe(true);
  });

  it("speaks Spanish with a Spanish voice", async () => {
    const { deepgram, say } = await practise();
    say("Hola, tengo una fuga en la cocina", "es-US");
    await waitFor(() => deepgram.spoken.some(({ url }) => url.searchParams.get("model") === "aura-2-estrella-es"));
  });

  it.each([401, 402, 429, 500])("sends an empty frame, and spends nothing, when Deepgram answers %i", async (status) => {
    const { deepgram, line, sounds, voiced, say } = await practise();
    await waitFor(() => voiced().length >= 1 && sounds().length === voiced().length);
    const before = await spent(line);
    deepgram.answer.status = status;
    const [count] = [sounds().length];
    say("My sink is leaking");
    await waitFor(() => sounds().length > count && sounds().length === voiced().length);
    expect(sounds().slice(count).every((sound) => sound === "")).toBe(true);
    await waitFor(async () => Math.abs((await spent(line)) - before) < 1e-9);
  });

  it("isn't paid for when the caller turned it off", async () => {
    const { deepgram, events } = await practise({}, [{ type: "voice", on: false }]);
    await waitFor(() => events().filter((event) => event.type === "text").length >= 3);
    expect(events().some((event) => event.type === "text" && event.voiced)).toBe(false);
    expect(deepgram.spoken).toEqual([]);
  });

  it("counts towards the day's money, and stops when that's gone", async () => {
    const paid = await practise();
    await waitFor(() => paid.voiced().length >= 1 && paid.sounds().length === paid.voiced().length);
    expect(await spent(paid.line)).toBeCloseTo(paid.voiced().reduce((total, text) => total + costOfSpeaking(text), 0), 9);
    const broke = await practise({ CAP_MODEL_USD_PER_DAY: "0.000001" });
    await waitFor(() => broke.voiced().length >= 1 && broke.sounds().length === broke.voiced().length);
    expect(broke.sounds().every((sound) => sound === "")).toBe(true);
    expect(broke.deepgram.spoken).toEqual([]);
  });

  it("asks for one sentence at a time", async () => {
    const { deepgram, say, sounds, voiced } = await practise();
    deepgram.answer.delayMs = 20;
    for (let turn = 0; turn < 8; turn += 1) say("My sink is leaking");
    await waitFor(() => voiced().length > 8 && sounds().length === voiced().length, 5_000);
    expect(deepgram.busiest()).toBe(1);
  });

  it("leaves the talking to the page for a while after Deepgram fails", async () => {
    const { deepgram, say, sounds, voiced } = await practise();
    await waitFor(() => voiced().length >= 2 && sounds().length === voiced().length);
    deepgram.answer.status = 500;
    const [asked, count] = [deepgram.spoken.length, sounds().length];
    for (let turn = 0; turn < 3; turn += 1) say("My sink is leaking");
    await waitFor(() => sounds().length >= count + 3 && sounds().length === voiced().length);
    expect(deepgram.spoken).toHaveLength(asked + 1);
  });

  it("finishes the goodbye before the line closes", async () => {
    const { deepgram, say, frames, sounds, voiced, closed, events } = await practise({ CAP_CALL_SECONDS: "360" });
    await waitFor(() => sounds().length >= 1);
    deepgram.answer.delayMs = 60;
    for (const words of ["You're a f***ing idiot", "Shut up you stupid bitch", "Fuck off", "Fuck you"]) say(words);
    await waitFor(() => events().some((event) => event.type === "end"), 5_000);
    expect(await closed).toBe(1000);
    expect(sounds()).toHaveLength(voiced().length);
    expect(frames.at(-1)).toEqual({ type: "end" });
  });
});

describe("listening in a practice call", () => {
  const sound = Buffer.alloc(3_200, 1);

  async function listening(env: Record<string, string> = {}, before: object[] = []) {
    const call = await practise(env, before);
    call.send({ type: "listen", on: true });
    call.socket.send(sound); // Sent before Deepgram's line is open, so it has to be kept.
    await waitFor(() => call.deepgram.lines[0]?.bytes === sound.length);
    const deepgramLine = call.deepgram.lines[0];
    if (!deepgramLine) throw new Error("Never listened");
    const heard = () => call.events().filter((event) => event.type === "heard");
    return { ...call, deepgramLine, heard, hears: (message: object) => deepgramLine.socket.send(JSON.stringify(message)) };
  }

  it("asks for the line's languages, privately", async () => {
    const { deepgramLine } = await listening();
    const asked = deepgramLine.url.searchParams;
    expect(deepgramLine.authorization).toBe(`Token ${KEY}`);
    expect(asked.getAll("language_hint").sort()).toEqual(["en", "es", "hi"]);
    expect(Object.fromEntries(asked)).toMatchObject({ model: "nova-3", language: "multi", encoding: "linear16", sample_rate: "16000", mip_opt_out: "true" });
  });

  it("passes on what it hears, then the whole turn with its language", async () => {
    const { hears, heard } = await listening();
    hears(results("मेरे नल", { language: "hi" }));
    hears(results("मेरे नल से", { final: true, language: "hi" }));
    hears(results("पानी टपक रहा है sir", { final: true, ends: true, language: "hi" }));
    await waitFor(() => heard().some((event) => event.type === "heard" && event.final));
    expect(heard().map((event) => (event.type === "heard" ? [event.text, event.final, event.lang] : null))).toEqual([
      ["मेरे नल", false, null],
      ["मेरे नल से", false, "hi"],
      ["मेरे नल से पानी टपक रहा है sir", true, "hi"],
    ]);
  });

  it("only pays for the sound it was sent", async () => {
    const { line, send, deepgramLine, events } = await listening({}, [{ type: "voice", on: false }]);
    const before = await spent(line);
    expect(before).toBeCloseTo(costOfListening(360), 9);
    send({ type: "listen", on: false });
    await waitFor(() => events().some((event) => event.type === "deaf"));
    expect(deepgramLine.told).toContain("CloseStream");
    await waitFor(async () => Math.abs(before - (await spent(line)) - costOfListening(360) + costOfListening(0.1)) < 1e-6);
  });

  it("stops at the longest a call may last", async () => {
    const { socket, deepgramLine, events } = await listening({ CAP_CALL_SECONDS: "1" });
    for (let piece = 0; piece < 20; piece += 1) socket.send(sound);
    await waitFor(() => events().some((event) => event.type === "deaf"));
    expect(deepgramLine.bytes).toBeLessThanOrEqual(32_000);
  });

  it("closes Deepgram's line when the page goes away", async () => {
    const { socket, deepgramLine } = await listening();
    socket.terminate();
    await waitFor(() => deepgramLine.told.includes("CloseStream"));
  });

  it("tells the page when Deepgram drops the line", async () => {
    const { deepgramLine, events } = await listening();
    deepgramLine.socket.close(1011);
    await waitFor(() => events().some((event) => event.type === "deaf" && event.failed));
  });

  it("cuts off a page that sends far too much", async () => {
    const { socket, closed } = await listening();
    for (let piece = 0; piece < 1_250; piece += 1) socket.send(Buffer.alloc(2));
    expect(await closed).toBe(1008);
  });

  it("stops for good when the call ends, even before the page hangs up", async () => {
    const { deepgram, deepgramLine, say, send, events, closed } = await listening();
    deepgram.answer.delayMs = 150;
    for (const words of ["You're a f***ing idiot", "Shut up you stupid bitch", "Fuck off", "Fuck you"]) say(words);
    await waitFor(() => deepgramLine.told.includes("CloseStream"), 5_000);
    expect(events().some((event) => event.type === "end")).toBe(false);
    send({ type: "listen", on: true });
    expect(await closed).toBe(1000);
    expect(deepgram.lines).toHaveLength(1);
  });

  it("cuts off a page that sends sound in bigger pieces than ours does", async () => {
    const { socket, closed, deepgramLine } = await listening();
    socket.send(Buffer.alloc(3_202));
    expect(await closed).toBe(1008);
    expect(deepgramLine.bytes).toBe(sound.length);
  });

  it("stops opening lines for a page that mutes over and over", async () => {
    const { socket, deepgram, events } = await listening();
    for (let turn = 0; turn < 40; turn += 1) for (const on of [false, true]) socket.send(JSON.stringify({ type: "listen", on }));
    await waitFor(() => events().some((event) => event.type === "deaf" && event.failed));
    expect(deepgram.lines.length).toBeLessThanOrEqual(20);
  });

  describe("before the money for it is set aside", () => {
    /** One call's sound with a budget that answers when the test says so. */
    function waiting() {
      const socket = Object.assign(new EventEmitter(), { readyState: 1, OPEN: 1, sent: [] as unknown[], send(frame: string) { this.sent.push(JSON.parse(frame)); } });
      const line = { heard: 0, stopped: false, hear: (piece: Buffer) => void (line.heard += piece.length), stop: () => void (line.stopped = true) };
      const listen = vi.fn(() => line);
      const settle = vi.fn(async () => undefined);
      const answer = { yes: () => undefined as void, no: () => undefined as void };
      const reserve = () => new Promise<Spending>((resolve, reject) => {
        answer.yes = () => resolve({ settle });
        answer.no = () => reject(new Error("Today's model budget is used up"));
      });
      const speech = { speaks: () => false, speak: async () => Buffer.alloc(0), listen };
      new PracticeSound(socket as unknown as WebSocket, { speech, languages: ["en"], reserve, maxSeconds: 360, log: silentLog });
      const send = (message: object) => socket.emit("message", Buffer.from(JSON.stringify(message)), false);
      send({ type: "listen", on: true });
      socket.emit("message", sound, true);
      return { socket, line, listen, settle, answer, send };
    }

    it("opens no line, and then passes on what was said meanwhile", async () => {
      const { listen, line, answer } = waiting();
      expect(listen).not.toHaveBeenCalled();
      answer.yes();
      await waitFor(() => line.heard === sound.length);
      expect(listen).toHaveBeenCalledTimes(1);
    });

    it("never opens one when there's no money, and tells the page", async () => {
      const { listen, socket, answer } = waiting();
      answer.no();
      await waitFor(() => socket.sent.length > 0);
      expect(socket.sent).toEqual([{ type: "deaf", failed: true }]);
      expect(listen).not.toHaveBeenCalled();
    });

    it("never opens one for somebody who muted already, and gives the money back", async () => {
      const { listen, settle, answer, send } = waiting();
      send({ type: "listen", on: false });
      answer.yes();
      await waitFor(() => settle.mock.calls.length > 0);
      expect(listen).not.toHaveBeenCalled();
    });
  });

  it("ignores sound when nobody asked to be heard", async () => {
    const { socket, deepgram, say, voiced } = await practise();
    for (let piece = 0; piece < 300; piece += 1) socket.send(sound);
    const before = voiced().length;
    say("My sink is leaking");
    await waitFor(() => voiced().length > before);
    expect(deepgram.lines).toEqual([]);
  });
});

describe("putting a turn together", () => {
  it("ends on a long gap when no pause was marked", () => {
    const turn = new Turn();
    expect(turn.take(results("my sink", { final: true }))).toMatchObject({ text: "my sink", isFinal: false });
    expect(turn.take({ type: "UtteranceEnd", channel: [0, 1], last_word_end: 2.3 })).toEqual({ text: "my sink", isFinal: true, lang: "en" });
    expect(turn.take({ type: "UtteranceEnd", channel: [0, 1], last_word_end: -1 })).toBeNull();
  });

  it("makes nothing of silence or messages it doesn't know", () => {
    const turn = new Turn();
    for (const message of [results(""), results("", { final: true, ends: true }), { type: "Metadata" }, null, "x"]) expect(turn.take(message)).toBeNull();
  });

  it("goes by most of the words when languages are mixed, and forgets them after", () => {
    const turn = new Turn();
    turn.take(results("mera sink leak ho raha hai", { final: true, language: "hi" }));
    expect(turn.take(results("okay", { final: true, ends: true, language: "en" }))?.lang).toBe("hi");
    expect(turn.take(results("hello there", { final: true, ends: true, language: "en" }))?.lang).toBe("en");
    expect(turn.take(results("bonjour", { final: true, ends: true, language: "fr" }))?.lang).toBeNull();
  });
});

describe("without a speech service", () => {
  it("leaves the page to its own voice", async () => {
    const line = await testApp();
    closers.push(() => line.app.close());
    expect((await line.api("GET", "/health")).body).toMatchObject({ speech: false });
  });
});
