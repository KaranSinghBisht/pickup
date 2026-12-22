import { VoiceToken } from "@pickup/core";
import { afterEach, describe, expect, it } from "vitest";
import { DEMO_NUMBER, PUBLIC_URL, testApp, TWILIO_ENV, type TestApp } from "./app-helpers.js";
import { OWNER, STRANGER, waitFor } from "./helpers.js";
import { CALLER, relay, sign, ticketIn, webhook } from "./twilio-helpers.js";

let current: TestApp | null = null;
const start = async (env: Record<string, string> = {}) => (current = await testApp({ ...TWILIO_ENV, ...env }));
afterEach(async () => {
  await current?.app.close();
  current = null;
});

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

  it("gets through after a run of callers who hung up before the line opened", async () => {
    const line = await start({ CAP_CALL_MINUTES_PER_DAY: "12" });
    const ring = (last: number) => webhook(line, "/twilio/voice", { From: `+1415555020${last}`, To: DEMO_NUMBER });
    for (let last = 0; last < 9; last += 1) expect((await ring(last)).body).toContain("ConversationRelay");
    const { received } = await relay(line, ticketIn((await ring(9)).body));
    await waitFor(() => received.length >= 1);
    expect((await line.store.listCalls("demo"))[0]).toMatchObject({ status: "live", callerNumber: "+14155550209" });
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
    const first = await webhook(line, "/twilio/voice", { From: CALLER, To: DEMO_NUMBER });
    const { received } = await relay(line, ticketIn(first.body));
    await waitFor(() => received.length >= 1);
    const other = await webhook(line, "/twilio/voice", { From: "+14155550199", To: DEMO_NUMBER });
    expect(other.body).toContain("<Say");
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
