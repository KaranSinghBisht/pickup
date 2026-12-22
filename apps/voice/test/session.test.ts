import { PHRASES } from "@pickup/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FakeModel, startLine, waitFor } from "./helpers.js";

afterEach(() => vi.useRealTimers());

describe("the opening", () => {
  it("is fixed, one line per language, and each closes its own reply", async () => {
    const line = await startLine();
    const texts = line.events.filter((event) => event.type === "text");
    expect(texts.length).toBeGreaterThanOrEqual(3);
    expect(texts.every((event) => event.last)).toBe(true);
    expect(texts[0]).toMatchObject({ lang: "en" });
    expect(texts[0]?.token).toContain("AI");
    expect(new Set(texts.map((event) => event.lang))).toEqual(new Set(["en", "hi", "es"]));
  });
});

describe("rules on the wire", () => {
  it("never lets an invented price reach the caller", async () => {
    const line = await startLine({ brain: new FakeModel(["Sure. A new door costs ₹4,500. Where do you live?"]) });
    await line.say("How much is a new door?");
    expect(line.spoken()).not.toContain("4,500");
    expect(line.spoken()).toContain(PHRASES.en.priceDeferral("Asha"));
    expect(line.spoken()).toContain("Where do you live?");
    const rule = line.events.find((event) => event.type === "rule");
    expect(rule).toMatchObject({ firing: { rule: "price", original: "A new door costs ₹4,500." } });
    const call = await line.record();
    expect(call.rules).toHaveLength(1);
    expect(call.transcript.at(-1)?.text).not.toContain("4,500");
  });

  it("lets the owner's own price through", async () => {
    const line = await startLine({ brain: new FakeModel(["A visit is ₹300."]) });
    await line.say("How much is a visit?");
    expect(line.spoken()).toContain("₹300");
    expect((await line.record()).rules).toEqual([]);
  });

  it("replaces a promise the owner never made", async () => {
    const line = await startLine({ brain: new FakeModel(["You're booked for Tuesday at 5 PM."]) });
    await line.say("Can Asha come on Tuesday?");
    expect(line.spoken()).not.toContain("booked");
    expect(line.events.find((event) => event.type === "rule")).toMatchObject({ firing: { rule: "promise" } });
  });

  it("answers danger with a fixed line before the model is asked", async () => {
    const model = new FakeModel([]);
    const line = await startLine({ brain: model });
    await line.say("I can smell gas in my kitchen");
    expect(model.requests).toHaveLength(0);
    expect(line.spoken()).toContain("112");
    expect(await line.record()).toMatchObject({ emergency: "gas" });
  });

  it("warns once about abuse, then ends the call", async () => {
    const line = await startLine();
    await line.say("fuck you, you stupid bitch");
    expect(line.spoken()).toContain(PHRASES.en.abuseWarning);
    await line.say("fuck you bitch");
    await waitFor(async () => (await line.record()).status === "ready");
    expect(line.events.at(-1)).toEqual({ type: "end" });
    expect(await line.record()).toMatchObject({ endReason: "abuse" });
  });
});

describe("interruption", () => {
  it("stops the reply and keeps only what the caller heard", async () => {
    let stopped = false;
    const model = new FakeModel([
      async function* ({ signal }) {
        yield { type: "text", token: "We can look at the door. Then we check the frame. " };
        await new Promise<void>((resolve) => signal.addEventListener("abort", () => resolve(), { once: true }));
        stopped = true;
        yield { type: "text", token: "And this must never be said." };
      },
      "Okay, the window then.",
    ]);
    const line = await startLine({ brain: model });
    const first = line.say("My door is broken");
    await waitFor(() => line.spoken().includes("frame"));
    await line.session.receive({ type: "interrupt", utteranceUntilInterrupt: "We can look at" });
    await first;
    expect(stopped).toBe(true);
    await line.say("No wait, it's the window");
    expect(line.spoken()).not.toContain("never be said");
    const call = await line.record();
    const cut = call.transcript.find((turn) => turn.interrupted);
    expect(cut?.text).toBe("We can look at");
    expect(model.requests[1]?.history.map((turn) => turn.text)).toContain("We can look at");
    expect(call.transcript.at(-1)?.text).toBe("Okay, the window then.");
  });

  it("closes the interrupted reply so the next one starts clean", async () => {
    const model = new FakeModel([
      async function* ({ signal }) {
        yield { type: "text", token: "One moment please. " };
        await new Promise<void>((resolve) => signal.addEventListener("abort", () => resolve(), { once: true }));
      },
    ]);
    const line = await startLine({ brain: model });
    const first = line.say("Hello there friend");
    await waitFor(() => line.spoken().includes("One moment"));
    await line.session.receive({ type: "interrupt", utteranceUntilInterrupt: "One" });
    await first;
    expect(line.events.filter((event) => event.type === "text").at(-1)).toMatchObject({ token: "", last: true });
  });
});

describe("the backup script", () => {
  it("takes over in the same turn when the model fails", async () => {
    const line = await startLine({ brain: new FakeModel([new Error("overloaded")]) });
    await line.say("My kitchen door is broken");
    expect(line.events.some((event) => event.type === "problem")).toBe(true);
    const call = await line.record();
    expect(call.brain).toBe("script");
    expect(call.transcript.at(-1)).toMatchObject({ who: "agent", source: "script" });
    await line.say("In Pune");
    expect((await line.record()).transcript.at(-1)?.who).toBe("agent");
  });

  it("takes a whole call to a finished message for the owner", async () => {
    const line = await startLine();
    for (const words of ["My kitchen door won't close", "Kothrud, Pune", "Tomorrow if possible", "Ravi", "After 5 PM"]) {
      await line.say(words);
    }
    await waitFor(async () => (await line.record()).status === "ready");
    const call = await line.record();
    expect(call.endReason).toBe("completed");
    expect(call.lead).toMatchObject({ callerName: "Ravi", job: "My kitchen door won't close", area: "Kothrud, Pune" });
    expect(call.summary).toMatchObject({ lang: "en" });
    expect(call.replyMs.length).toBe(5);
  });
});

describe("language", () => {
  it("follows the caller and says so", async () => {
    const line = await startLine();
    await line.say("मेरा दरवाज़ा टूट गया है", "en-US");
    expect(line.events).toContainEqual({ type: "language", language: "hi" });
    expect((await line.record()).transcript.at(-1)).toMatchObject({ who: "agent", lang: "hi" });
    await line.say("Actually, can we speak in English please?");
    expect((await line.record()).transcript.at(-1)).toMatchObject({ lang: "en" });
  });

  it("never passes off untranslated words as a translation", async () => {
    const line = await startLine();
    await line.say("मेरा दरवाज़ा टूट गया है");
    await line.session.close();
    const call = await line.record();
    expect(call.status).toBe("ready");
    expect(call.summary?.lang).toBe("en");
    expect(call.transcript.every((turn) => turn.translated === null)).toBe(true);
  });
});

describe("time", () => {
  it("ends at the time limit and tells the caller", async () => {
    vi.useFakeTimers();
    const line = await startLine({ env: { CAP_CALL_SECONDS: "30" } });
    await vi.advanceTimersByTimeAsync(30_000);
    expect(line.spoken()).toContain(PHRASES.en.timeLimit("Asha"));
    await vi.advanceTimersByTimeAsync(10);
    expect(await line.record()).toMatchObject({ endReason: "time_limit", status: "ready" });
    expect(line.events.at(-1)).toEqual({ type: "end" });
  });

  it("checks on a silent caller once, then says goodbye", async () => {
    vi.useFakeTimers();
    const line = await startLine({ start: { channel: "phone" } });
    await vi.advanceTimersByTimeAsync(20_000);
    expect(line.spoken()).toContain(PHRASES.en.stillThere);
    await vi.advanceTimersByTimeAsync(20_100);
    expect(await line.record()).toMatchObject({ endReason: "caller_silent", status: "ready" });
  });

  it("lets the goodbye play out, and carries on if the caller speaks", async () => {
    vi.useFakeTimers();
    const goodbye = new FakeModel([
      async function* () {
        yield { type: "text", token: "Asha will call you back. Goodbye." };
        yield { type: "end_call" };
      },
      "Yes, of course.",
    ]);
    const line = await startLine({ brain: goodbye, speakingMs: () => 3_000 });
    await line.say("That's all I need");
    await vi.advanceTimersByTimeAsync(1_000);
    expect(line.events.some((event) => event.type === "end")).toBe(false);
    await line.say("Oh wait, one more thing about the hinges");
    await vi.advanceTimersByTimeAsync(5_000);
    expect(line.spoken()).toContain("Yes, of course.");
    expect(line.events.some((event) => event.type === "end")).toBe(false);
    await line.session.close();
  });
});
