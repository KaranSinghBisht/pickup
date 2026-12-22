import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ServerEars } from "../features/practice/server-ears";
import { Speaker } from "../features/practice/speaker";

const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

describe("the microphone", () => {
  const file = readFileSync(new URL("../public/microphone.js", import.meta.url), "utf8");

  /** Runs the page's sound code the way a browser would, 128 samples at a time. */
  function record(sampleRate: number, wave: (second: number) => number, seconds: number): Int16Array[] {
    const pieces: Int16Array[] = [];
    let Processor: new () => { process(inputs: Float32Array[][]): boolean } = class { process() { return true; } };
    class AudioWorkletProcessor { port = { postMessage: (piece: ArrayBuffer) => pieces.push(new Int16Array(piece)) }; }
    runInNewContext(file, { AudioWorkletProcessor, sampleRate, Int16Array, Math, registerProcessor: (_: string, made: typeof Processor) => { Processor = made; } });
    const microphone = new Processor();
    for (let at = 0; at < sampleRate * seconds; at += 128) {
      microphone.process([[Float32Array.from({ length: 128 }, (_, step) => wave((at + step) / sampleRate))]]);
    }
    return pieces;
  }

  it.each([16_000, 44_100, 48_000])("turns %i samples a second into 16,000, in tenths of a second", (rate) => {
    const pieces = record(rate, (second) => 0.5 * Math.sin(2 * Math.PI * 200 * second), 1.01);
    expect(pieces).toHaveLength(10);
    expect(pieces.every((piece) => piece.length === 1_600)).toBe(true);
    const all = pieces.flatMap((piece) => [...piece]);
    expect(Math.max(...all) / 32_767).toBeCloseTo(0.5, 1);
    // A 200 Hz tone crosses zero 400 times a second, whatever it was recorded at.
    const crossings = all.filter((sample, index) => index > 0 && sample >= 0 !== (all[index - 1] ?? 0) >= 0).length;
    expect(crossings).toBeGreaterThan(395);
    expect(crossings).toBeLessThan(405);
  });

  it("keeps loud sound within range", () => {
    const loudest = record(48_000, () => 3, 0.2).flatMap((piece) => [...piece]);
    expect(Math.max(...loudest)).toBe(32_767);
  });
});

describe("turning the microphone off", () => {
  afterEach(() => vi.unstubAllGlobals());
  type Step = "permission" | "code" | "resume";

  /** A pretend browser whose microphone gets stuck at one step until `unstick` is called. */
  function browser(stuckAt: Step | null) {
    const track = { isOn: false, stop() { track.isOn = false; } };
    const ports: { onmessage: ((message: { data: ArrayBuffer }) => void) | null }[] = [];
    let unstick = () => {};
    const step = (name: Step) => (name === stuckAt ? new Promise<void>((resolve) => { unstick = resolve; }) : Promise.resolve());
    const getUserMedia = async () => { await step("permission"); track.isOn = true; return { getTracks: () => [track] }; };
    class AudioContext {
      state = "running";
      audioWorklet = { addModule: () => step("code") };
      createMediaStreamSource() { return { connect() {} }; }
      resume() { return step("resume"); }
      async close() { this.state = "closed"; }
    }
    class AudioWorkletNode { port = { onmessage: null }; constructor() { ports.push(this.port); } }
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
    vi.stubGlobal("AudioContext", AudioContext);
    vi.stubGlobal("AudioWorkletNode", AudioWorkletNode);
    const sent: unknown[] = [];
    const ears = new ServerEars(() => ({ send: (message: unknown) => { sent.push(message); } }) as never);
    const stopped: (string | null)[] = [];
    const listen = () => ears.listen({ onPartial() {}, onFinal() {}, onStop: (problem) => stopped.push(problem) });
    const speak = () => ports.forEach((port) => port.onmessage?.({ data: new ArrayBuffer(2) }));
    return { track, sent, stopped, listen, speak, unstick: () => unstick() };
  }

  it("sends sound while it's on, and nothing after", async () => {
    const { track, sent, stopped, listen, speak } = browser(null);
    const stop = listen();
    await settle();
    speak();
    expect(track.isOn).toBe(true);
    expect(sent).toEqual([{ type: "listen", on: true }, expect.any(ArrayBuffer)]);
    stop();
    speak();
    expect(track.isOn).toBe(false);
    expect(sent.slice(2)).toEqual([{ type: "listen", on: false }]);
    expect(stopped).toEqual([null]);
  });

  it.each(["code", "resume"] as const)("works at once while it's still starting (%s)", async (stuckAt) => {
    const { track, sent, listen, speak, unstick } = browser(stuckAt);
    const stop = listen();
    await settle();
    expect(track.isOn).toBe(true);
    stop();
    expect(track.isOn).toBe(false);
    speak();
    unstick();
    await settle();
    speak();
    expect(sent).toEqual([]);
  });

  it("works when permission comes after the call has ended", async () => {
    const { track, sent, listen, unstick } = browser("permission");
    listen()();
    unstick();
    await settle();
    expect(track.isOn).toBe(false);
    expect(sent).toEqual([]);
  });
});

describe("the agent's voice in the page", () => {
  afterEach(() => vi.unstubAllGlobals());

  /** A pretend browser: sounds last until finish() is called, and "bad" can't be read. */
  function browser() {
    const said: string[] = [];
    let end: (() => void) | null = null;
    const clock = { currentTime: 0 };
    class AudioContext {
      state = "running";
      destination = {};
      get currentTime() { return clock.currentTime; }
      async resume() {}
      async close() {}
      async decodeAudioData(bytes: ArrayBuffer) {
        const name = new TextDecoder().decode(bytes);
        if (name === "bad") throw new Error("Unreadable");
        return { name, duration: 2 };
      }
      createBufferSource() {
        const source = {
          buffer: { name: "" }, onended: null as (() => void) | null, connect() {},
          start() { said.push(`sound ${source.buffer.name}`); end = () => source.onended?.(); },
          stop() { source.onended?.(); },
        };
        return source;
      }
    }
    class SpeechSynthesisUtterance { onend: (() => void) | null = null; onerror = null; constructor(readonly text: string) {} }
    const speechSynthesis = {
      getVoices: () => [], cancel: () => undefined,
      speak: (utterance: SpeechSynthesisUtterance) => { said.push(`browser ${utterance.text}`); end = () => utterance.onend?.(); },
    };
    vi.stubGlobal("AudioContext", AudioContext);
    vi.stubGlobal("SpeechSynthesisUtterance", SpeechSynthesisUtterance);
    vi.stubGlobal("window", { speechSynthesis });
    const speaking: boolean[] = [];
    const speaker = new Speaker((on) => speaking.push(on));
    speaker.unlock();
    const finish = async () => { end?.(); await settle(); };
    return { speaker, said, speaking, clock, finish };
  }
  const sound = (name: string) => Promise.resolve(new TextEncoder().encode(name).buffer as ArrayBuffer);
  const sentence = (text: string, from: Promise<ArrayBuffer | null> | null) => ({ text, locale: "en-US", sound: from });

  it("plays each sentence in turn, and uses the browser's voice where there's no sound", async () => {
    const { speaker, said, speaking, finish } = browser();
    speaker.say(sentence("One.", sound("one")));
    speaker.say(sentence("Two.", sound("")));
    speaker.say(sentence("Three.", sound("bad")));
    speaker.say(sentence("Four.", null));
    speaker.say(sentence("Five.", Promise.resolve(null)));
    await settle();
    expect(said).toEqual(["sound one"]);
    for (let left = 5; left > 0; left -= 1) await finish();
    expect(said).toEqual(["sound one", "browser Two.", "browser Three.", "browser Four.", "browser Five."]);
    expect(speaking).toEqual([true, false]);
  });

  it("says how much was heard when it's talked over", async () => {
    const { speaker, said, clock, finish } = browser();
    speaker.say(sentence("Hello there.", sound("hello")));
    speaker.say(sentence("Where is the property located?", sound("where")));
    speaker.say(sentence("Never said.", sound("never")));
    await settle();
    await finish();
    clock.currentTime = 1;
    expect(speaker.interrupt()?.heard).toBe("Hello there. Where is the");
    await settle();
    expect(said).toEqual(["sound hello", "sound where"]);
    expect(speaker.interrupt()).toBeNull();
  });

  it("doesn't start a sentence whose sound arrives after it was talked over", async () => {
    const { speaker, said } = browser();
    let arrive: (bytes: ArrayBuffer | null) => void = () => undefined;
    speaker.say(sentence("Late.", new Promise((resolve) => { arrive = resolve; })));
    expect(speaker.interrupt()).toMatchObject({ heard: "" });
    speaker.say(sentence("New.", sound("new")));
    arrive(await sound("late"));
    await settle();
    expect(said).toEqual(["sound new"]);
  });

  it("stays quiet when it's muted", async () => {
    const { speaker, said } = browser();
    speaker.enabled = false;
    speaker.say(sentence("One.", sound("one")));
    await settle();
    expect(said).toEqual([]);
  });
});
