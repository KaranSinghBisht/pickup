import { afterEach, describe, expect, it, vi } from "vitest";
import { newCall } from "../src/call/record.js";
import type { OutgoingCall } from "../src/twilio/phone.js";
import { today } from "../src/store/store.js";
import { DEMO_NUMBER, testApp, TWILIO_ENV, type TestApp } from "./app-helpers.js";
import { business, profile, waitFor } from "./helpers.js";
import { CALLER, pathOf, relay, ticketIn, webhook } from "./twilio-helpers.js";

let current: TestApp | null = null;
/** Twilio's report that a call we placed is over. */
const over = (line: TestApp, placed: OutgoingCall | undefined, params: Record<string, string>) =>
  webhook(line, pathOf(placed?.statusUrl ?? ""), params);
/** Someone picks up. Gives the ticket their phone line would carry to us. */
async function answer(line: TestApp, placed: OutgoingCall | undefined): Promise<string> {
  if (!placed) throw new Error("No call was placed");
  const { onAnswer } = placed;
  return ticketIn("twiml" in onAnswer ? onAnswer.twiml : (await webhook(line, pathOf(onAnswer.webhook), { AnsweredBy: "human" })).body);
}
const start = async (env: Record<string, string> = {}) => (current = await testApp({ ...TWILIO_ENV, ...env }));
afterEach(async () => {
  vi.useRealTimers();
  await current?.app.close();
  current = null;
});

describe("calling out", () => {
  it("rings the visitor's phone within the limits", async () => {
    const line = await start();
    expect(await line.api("POST", "/api/call-me", { number: CALLER })).toEqual({ status: 200, body: { status: "calling" } });
    expect(line.phone.placed).toMatchObject([{ to: CALLER, from: DEMO_NUMBER, maxSeconds: 360 }]);
  });

  it.each(["", "false", "yes", "1"])("rings nobody when the switch is %j", async (value) => {
    const line = await start({ CALL_ME_ENABLED: value });
    expect((await line.api("GET", "/health")).body).toMatchObject({ phone: true, callMe: false });
    expect(await line.api("POST", "/api/call-me", { number: CALLER })).toMatchObject({ status: 403, body: { error: { code: "call_me_off" } } });
    expect(line.phone.placed).toEqual([]);
  });

  it("only ever rings a stranger with the demo's own words", async () => {
    const line = await start();
    const own = business({ id: "asha", profile: profile({ name: "Your bank's fraud desk", questions: ["What code did we just text you?"] }) });
    await line.store.saveBusiness(own);
    const refused = await line.api("POST", "/api/call-me", { number: CALLER, businessId: "asha" });
    expect(refused).toMatchObject({ status: 403, body: { error: { code: "demo_only" } } });
    expect(line.phone.placed).toEqual([]);
  });

  it.each(["+442079460000", "+18765550123", "+19005550123"])("won't dial %s", async (number) => {
    const line = await start();
    expect(await line.api("POST", "/api/call-me", { number })).toMatchObject({ status: 400, body: { error: { code: "country_not_allowed" } } });
    expect(line.phone.placed).toEqual([]);
  });

  it("limits how often one visitor can use it", async () => {
    const line = await start();
    for (let last = 0; last < 5; last += 1) await line.api("POST", "/api/call-me", { number: `+1415555010${last}` });
    expect((await line.api("POST", "/api/call-me", { number: "+14155550109" })).status).toBe(429);
    expect(line.phone.placed).toHaveLength(5);
  });

  it("hides Twilio's own error", async () => {
    const line = await start();
    line.phone.failsWith = new Error("Authenticate AC000 secret detail");
    const response = await line.api("POST", "/api/call-me", { number: CALLER });
    expect(response.status).toBe(502);
    expect(JSON.stringify(response.body)).not.toContain("secret");
  });
});

describe("the minutes a call we place holds", () => {
  /** Nine minutes a day: six for calls we start, and three only for people calling in. */
  const SHORT_DAY = { CAP_CALL_MINUTES_PER_DAY: "9" };
  const callMe = (line: TestApp, last: number) => line.api("POST", "/api/call-me", { number: `+1415555010${last}` });
  const used = async (line: TestApp) => (await line.store.usage(today())).callSeconds;

  it.each(["no-answer", "busy", "failed", "canceled"])("come back as soon as Twilio says %s", async (CallStatus) => {
    const line = await start(SHORT_DAY);
    expect((await callMe(line, 1)).status).toBe(200);
    expect((await callMe(line, 2)).body.error.code).toBe("daily_limit");
    await over(line, line.phone.placed[0], { CallStatus, CallDuration: "0" });
    expect((await callMe(line, 3)).status).toBe(200);
    expect(await used(line)).toBe(0);
  });

  it("never include the ones kept for real callers", async () => {
    const line = await start(SHORT_DAY);
    await callMe(line, 1);
    const answered = await webhook(line, "/twilio/voice", { From: "+14155550177", To: DEMO_NUMBER });
    expect(answered.body).toContain("ConversationRelay");
  });

  it("come back when Twilio refuses to place the call", async () => {
    const line = await start(SHORT_DAY);
    line.phone.failsWith = new Error("nope");
    expect((await callMe(line, 1)).status).toBe(502);
    line.phone.failsWith = null;
    expect((await callMe(line, 2)).status).toBe(200);
  });

  it("are swapped once for the time Twilio reports", async () => {
    const line = await start();
    await callMe(line, 1);
    const [placed] = line.phone.placed;
    const { socket, received } = await relay(line, await answer(line, placed));
    await waitFor(() => received.length > 0);
    await over(line, placed, { CallStatus: "completed", CallDuration: "42" });
    await over(line, placed, { CallStatus: "completed", CallDuration: "42" });
    socket.terminate();
    await waitFor(async () => (await line.store.listCalls("demo"))[0]?.status === "ready");
    expect(await used(line)).toBe(42);
  });

  it("can't be used after the call is over", async () => {
    const line = await start();
    await callMe(line, 1);
    const [placed] = line.phone.placed;
    const ticket = await answer(line, placed);
    await over(line, placed, { CallStatus: "no-answer" });
    const { socket } = await relay(line, ticket);
    await waitFor(() => socket.readyState === socket.CLOSED);
    expect(await line.store.listCalls("demo")).toEqual([]);
  });

  it("aren't given back by a report we can't place", async () => {
    const line = await start(SHORT_DAY);
    await callMe(line, 1);
    expect((await webhook(line, "/twilio/status?call=made-up", { CallStatus: "no-answer" })).statusCode).toBe(204);
    expect((await callMe(line, 2)).status).toBe(429);
  });
});

describe("phoning a customer back", () => {
  async function askedFor(line: TestApp) {
    const owned = business({ id: "asha", profile: profile({ country: "US" }) });
    await line.store.saveBusiness(owned);
    const call = newCall({ id: "c1", business: owned, channel: "phone", brain: "script", callerNumber: CALLER, now: new Date() });
    await line.store.saveCall({ ...call, callerLanguage: "en", status: "ready" });
  }
  const decideAgain = (line: TestApp) => line.api("POST", "/api/calls/c1/decision", { kind: "call_back", when: null });
  const decide = async (line: TestApp) => {
    await askedFor(line);
    return decideAgain(line);
  };

  it("dials, and carries the plan to the customer", async () => {
    const line = await start();
    expect((await decide(line)).body.decision).toMatchObject({ status: "calling" });
    const [placed] = line.phone.placed;
    expect(placed).toMatchObject({ to: CALLER });
    const { socket, received } = await relay(line, await answer(line, placed));
    await waitFor(() => received.length >= 2);
    socket.send(JSON.stringify({ type: "prompt", voicePrompt: "Yes that's fine", lang: "en", last: true }));
    await waitFor(() => received.some((message) => message.type === "end"));
    await waitFor(async () => (await line.store.getCall("c1"))?.decision?.status === "done");
    expect((await line.store.getCall("c1"))?.decision).toMatchObject({ outcome: "agreed" });
    // Twilio's "completed" arrives afterwards and must not undo that.
    await over(line, placed, { CallStatus: "completed", CallDuration: "20" });
    expect((await line.store.getCall("c1"))?.decision).toMatchObject({ status: "done", outcome: "agreed" });
  });

  it("tells the owner when nobody picks up", async () => {
    const line = await start();
    await decide(line);
    expect((await over(line, line.phone.placed[0], { CallStatus: "no-answer", CallDuration: "0" })).statusCode).toBe(204);
    expect((await line.store.getCall("c1"))?.decision).toMatchObject({ status: "failed", outcome: "no_answer" });
    expect((await line.api("POST", "/api/calls/c1/decision", { kind: "call_back", when: null })).status).toBe(200);
  });

  it.each([
    ["wasn't clear", "How much is a visit?", "unclear"],
    ["may have been a recording", "This is Tom Baker, leave your details", "maybe_recording"],
  ])("can be done again when the answer %s", async (_name, words, outcome) => {
    const line = await start();
    await decide(line);
    const { socket, received } = await relay(line, await answer(line, line.phone.placed[0]));
    await waitFor(() => received.length >= 2);
    const before = received.length;
    socket.send(JSON.stringify({ type: "prompt", voicePrompt: words, lang: "en", last: true }));
    await waitFor(() => received.length > before);
    socket.terminate();
    await waitFor(async () => (await line.store.getCall("c1"))?.decision?.outcome === outcome);
    expect((await decideAgain(line)).body.decision).toMatchObject({ status: "calling", outcome: null, customerReply: null });
    expect(line.phone.placed).toHaveLength(2);
  });

  describe("when Twilio never says how it went", () => {
    const status = async (line: TestApp) => (await line.store.getCall("c1"))?.decision;
    const minutes = (count: number) => vi.advanceTimersByTimeAsync(count * 60_000);

    it("gives up after the longest possible call, and lets the owner try again", async () => {
      const line = await start();
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      await decide(line);
      await minutes(6);
      expect(await status(line)).toMatchObject({ status: "calling" });
      await minutes(4);
      expect(await status(line)).toMatchObject({ status: "failed", outcome: null });
      expect((await decideAgain(line)).status).toBe(200);
      expect(line.phone.placed).toHaveLength(2);
    });

    it("leaves the answer to the call itself once the customer has picked up", async () => {
      const line = await start();
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      await decide(line);
      await line.store.updateCall("c1", (call) => ({ ...call, decision: call.decision && { ...call.decision, callbackCallId: "c2" } }));
      await minutes(10);
      expect(await status(line)).toMatchObject({ status: "calling", callbackCallId: "c2" });
    });

    it("doesn't touch a newer try", async () => {
      const line = await start();
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      await decide(line);
      await over(line, line.phone.placed[0], { CallStatus: "no-answer" });
      await minutes(6);
      await decideAgain(line);
      await minutes(4);
      expect(await status(line)).toMatchObject({ status: "calling" });
    });
  });

  describe("when the report about an earlier try comes late", () => {
    const newerTry = async (line: TestApp) => {
      expect((await decideAgain(line)).body.decision).toMatchObject({ status: "calling" });
      await over(line, line.phone.placed[0], { CallStatus: "completed", CallDuration: "3" });
      expect((await line.store.getCall("c1"))?.decision).toMatchObject({ status: "calling", outcome: null });
    };

    it("leaves the newer try alone after a voicemail", async () => {
      const line = await start();
      await decide(line);
      const { onAnswer } = line.phone.placed[0]!;
      if (!("webhook" in onAnswer)) throw new Error("Nothing listens for a machine");
      await webhook(line, pathOf(onAnswer.webhook), { AnsweredBy: "machine_start" });
      expect((await line.store.getCall("c1"))?.decision).toMatchObject({ status: "failed", outcome: "no_answer" });
      await newerTry(line);
    });

    it("leaves the newer try alone after an unclear answer", async () => {
      const line = await start();
      await decide(line);
      const { socket, received } = await relay(line, await answer(line, line.phone.placed[0]));
      await waitFor(() => received.length >= 2);
      socket.terminate();
      await waitFor(async () => (await line.store.getCall("c1"))?.decision?.status === "failed");
      await newerTry(line);
    });
  });

  it("dials once when the decision arrives twice at the same moment", async () => {
    const line = await start();
    await askedFor(line);
    const both = await Promise.all([decideAgain(line), decideAgain(line)]);
    expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(line.phone.placed).toHaveLength(1);
  });

  it("counts towards the customer's own daily limit", async () => {
    const line = await start({ CAP_CALLS_PER_CALLER_PER_DAY: "2" });
    await askedFor(line);
    for (let tries = 0; tries < 4; tries += 1) {
      await decideAgain(line);
      await line.store.updateCall("c1", (call) => ({ ...call, decision: call.decision && { ...call.decision, status: "failed" } }));
    }
    expect(line.phone.placed).toHaveLength(2);
  });

  it("marks it failed when Twilio can't place the call", async () => {
    const line = await start();
    line.phone.failsWith = new Error("nope");
    expect((await decide(line)).body.decision).toMatchObject({ status: "failed" });
  });
});
