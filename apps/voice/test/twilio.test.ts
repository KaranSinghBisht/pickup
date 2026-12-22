import { VoiceToken } from "@pickup/core";
import twilio from "twilio";
import { afterEach, describe, expect, it } from "vitest";
import type { WebSocket } from "ws";
import { newCall } from "../src/call/record.js";
import { AUTH_TOKEN, DEMO_NUMBER, PUBLIC_URL, testApp, TWILIO_ENV, type TestApp } from "./app-helpers.js";
import { business, OWNER, profile, STRANGER, waitFor } from "./helpers.js";

const CALLER = "+14155550123";
let current: TestApp | null = null;
const start = async (env: Record<string, string> = {}) => (current = await testApp({ ...TWILIO_ENV, ...env }));
afterEach(async () => {
  await current?.app.close();
  current = null;
});

const sign = (url: string, params: Record<string, string> = {}) => twilio.getExpectedTwilioSignature(AUTH_TOKEN, url, params);

async function webhook({ app }: TestApp, path: string, params: Record<string, string>, signature?: string) {
  return app.inject({
    method: "POST",
    url: path,
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "x-twilio-signature": signature ?? sign(`${PUBLIC_URL}${path}`, params),
    },
    payload: new URLSearchParams(params).toString(),
  });
}

const ticketIn = (twiml: string) => /name="ticket" value="([0-9a-f]+)"/.exec(twiml)?.[1] ?? "";

interface Relay {
  socket: WebSocket;
  received: { type: string; token?: string }[];
}

async function relay({ app }: TestApp, ticket: string, url = `${PUBLIC_URL.replace("https", "wss")}/twilio/relay`): Promise<Relay> {
  const socket = await app.injectWS("/twilio/relay", { headers: { "x-twilio-signature": sign(url) } });
  const received: Relay["received"] = [];
  socket.on("message", (data) => received.push(JSON.parse(data.toString())));
  socket.send(JSON.stringify({ type: "setup", callSid: "CA1", customParameters: { ticket } }));
  return { socket, received };
}

describe("signatures", () => {
  it("refuses webhooks Twilio didn't sign", async () => {
    const line = await start();
    const params = { From: CALLER, To: DEMO_NUMBER };
    for (const path of ["/twilio/voice", "/twilio/status?call=x", "/twilio/ended"]) {
      expect((await webhook(line, path, params, "forged")).statusCode, path).toBe(403);
    }
    const changed = await webhook(line, "/twilio/voice", { ...params, From: "+19995550000" }, sign(`${PUBLIC_URL}/twilio/voice`, params));
    expect(changed.statusCode).toBe(403);
    const unsigned = await line.app.inject({ method: "POST", url: "/twilio/voice", payload: params });
    expect(unsigned.statusCode).toBe(403);
  });

  it("refuses a socket Twilio didn't sign", async () => {
    const { app } = await start();
    await expect(app.injectWS("/twilio/relay")).rejects.toThrow("403");
    await expect(app.injectWS("/twilio/relay", { headers: { "x-twilio-signature": "forged" } })).rejects.toThrow("403");
  });

  it("has no Twilio routes until Twilio is set up", async () => {
    current = await testApp();
    expect((await current.app.inject({ method: "POST", url: "/twilio/voice" })).statusCode).toBe(404);
  });
});

describe("an incoming call", () => {
  it("is handed to our socket in automatic language mode", async () => {
    const line = await start();
    const { body, statusCode } = await webhook(line, "/twilio/voice", { From: CALLER, To: DEMO_NUMBER });
    expect(statusCode).toBe(200);
    expect(body).toMatch(/<ConversationRelay [^>]*language="multi"/);
    expect(body).toMatch(/<Language code="multi" [^>]*ttsProvider="ElevenLabs"/);
    expect(body).toMatch(/<Language [^>]*transcriptionProvider="Deepgram"/);
    expect(body).toContain('profanityFilter="false"');
    expect(body).toContain('url="wss://voice.example.test/twilio/relay"');
    expect(body).toContain("Brightwater Plumbing");
    expect(ticketIn(body)).toHaveLength(48);
  });

  it("runs a whole call and sends Twilio only messages it knows", async () => {
    const line = await start();
    const { body } = await webhook(line, "/twilio/voice", { From: CALLER, To: DEMO_NUMBER });
    const { socket, received } = await relay(line, ticketIn(body));
    await waitFor(() => received.length >= 3);
    socket.send(JSON.stringify({ type: "prompt", voicePrompt: "Me sale agua del fregadero de la cocina", lang: "es", last: true }));
    await waitFor(() => received.some((message) => message.token?.includes("¿")) && received.length > 4);
    socket.send(JSON.stringify({ type: "prompt", voicePrompt: "Huele a gas en la cocina", lang: "es", last: true }));
    await waitFor(() => received.some((message) => message.token?.includes("911")));
    socket.terminate();
    await waitFor(async () => (await line.store.listCalls("demo"))[0]?.status === "ready");
    expect(new Set(received.map((message) => message.type))).toEqual(new Set(["text"]));
    expect(received.every((message) => !("lang" in message))).toBe(true);
    const [call] = await line.store.listCalls("demo");
    expect(call).toMatchObject({ channel: "phone", callerNumber: CALLER, callerLanguage: "es", twilioCallSid: "CA1", emergency: "gas" });
  });

  it("uses each ticket once", async () => {
    const line = await start();
    const { body } = await webhook(line, "/twilio/voice", { From: CALLER, To: DEMO_NUMBER });
    await relay(line, ticketIn(body));
    const second = await relay(line, ticketIn(body));
    await waitFor(() => second.socket.readyState === second.socket.CLOSED);
    expect(second.received).toEqual([]);
  });

  it("is refused politely past the caller's daily limit", async () => {
    const line = await start({ CAP_CALLS_PER_CALLER_PER_DAY: "1" });
    const params = { From: CALLER, To: DEMO_NUMBER };
    expect((await webhook(line, "/twilio/voice", params)).body).toContain("<Connect");
    const second = await webhook(line, "/twilio/voice", params);
    expect(second.body).toContain("<Say");
    expect(second.body).not.toContain("<Connect");
  });

  it("counts calls in progress against today's minutes", async () => {
    const line = await start({ CAP_CALL_MINUTES_PER_DAY: "6", CAP_CALL_SECONDS: "360" });
    expect((await webhook(line, "/twilio/voice", { From: CALLER, To: DEMO_NUMBER })).body).toContain("<Connect");
    const other = await webhook(line, "/twilio/voice", { From: "+14155550199", To: DEMO_NUMBER });
    expect(other.body).toContain("<Say");
  });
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
  async function decide(line: TestApp) {
    const owned = business({ id: "asha", profile: profile({ country: "US" }) });
    await line.store.saveBusiness(owned);
    const call = newCall({ id: "c1", business: owned, channel: "phone", brain: "script", callerNumber: CALLER, now: new Date() });
    await line.store.saveCall({ ...call, callerLanguage: "en", status: "ready" });
    return line.api("POST", "/api/calls/c1/decision", { kind: "call_back", when: null });
  }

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

  it("marks it failed when Twilio can't place the call", async () => {
    const line = await start();
    line.phone.failsWith = new Error("nope");
    expect((await decide(line)).body.decision).toMatchObject({ status: "failed" });
  });
});

describe("a browser call", () => {
  it("is tied to its visitor by us, not by the browser", async () => {
    const line = await start();
    const { token } = VoiceToken.parse((await line.api("POST", "/api/voice-token", { businessId: "demo" })).body);
    const payload = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString());
    const from = `client:${payload.grants.identity}`;
    const { body } = await webhook(line, "/twilio/voice", { From: from, To: "" });
    const { received } = await relay(line, ticketIn(body));
    await waitFor(() => received.length > 0);
    const [call] = await line.store.listCalls("demo");
    expect(call).toMatchObject({ channel: "browser", visitorId: OWNER, callerNumber: null });
    expect((await line.api("GET", `/api/calls/${call?.id}`, undefined, STRANGER)).status).toBe(404);
    expect((await webhook(line, "/twilio/voice", { From: from, To: "" })).body).not.toContain("<Connect");
  });
});
