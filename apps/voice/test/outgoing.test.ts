import { afterEach, describe, expect, it } from "vitest";
import { newCall } from "../src/call/record.js";
import { DEMO_NUMBER, PUBLIC_URL, testApp, TWILIO_ENV, type TestApp } from "./app-helpers.js";
import { business, profile, waitFor } from "./helpers.js";
import { CALLER, relay, ticketIn, webhook } from "./twilio-helpers.js";

let current: TestApp | null = null;
const start = async (env: Record<string, string> = {}) => (current = await testApp({ ...TWILIO_ENV, ...env }));
afterEach(async () => {
  await current?.app.close();
  current = null;
});

describe("calling out", () => {
  it("rings the visitor's phone within the limits", async () => {
    const line = await start();
    expect(await line.api("POST", "/api/call-me", { number: CALLER })).toEqual({ status: 200, body: { status: "calling" } });
    expect(line.phone.placed).toMatchObject([{ to: CALLER, from: DEMO_NUMBER, maxSeconds: 360, statusUrl: null }]);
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
    expect(placed).toMatchObject({ to: CALLER, statusUrl: `${PUBLIC_URL}/twilio/status?call=c1` });
    const { socket, received } = await relay(line, ticketIn(placed?.twiml ?? ""));
    await waitFor(() => received.length >= 2);
    socket.send(JSON.stringify({ type: "prompt", voicePrompt: "Yes that's fine", lang: "en", last: true }));
    await waitFor(() => received.some((message) => message.type === "end"));
    await waitFor(async () => (await line.store.getCall("c1"))?.decision?.status === "done");
    expect((await line.store.getCall("c1"))?.decision).toMatchObject({ outcome: "agreed" });
    // Twilio's "completed" arrives afterwards and must not undo that.
    await webhook(line, "/twilio/status?call=c1", { CallStatus: "completed" });
    expect((await line.store.getCall("c1"))?.decision).toMatchObject({ status: "done", outcome: "agreed" });
  });

  it("tells the owner when nobody picks up", async () => {
    const line = await start();
    await decide(line);
    expect((await webhook(line, "/twilio/status?call=c1", { CallStatus: "no-answer" })).statusCode).toBe(204);
    expect((await line.store.getCall("c1"))?.decision).toMatchObject({ status: "failed", outcome: "no_answer" });
    expect((await line.api("POST", "/api/calls/c1/decision", { kind: "call_back", when: null })).status).toBe(200);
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
