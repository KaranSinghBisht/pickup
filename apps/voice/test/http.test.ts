import { ApiError, Business, DraftResponse, Health, PracticeSession } from "@pickup/core";
import { afterEach, describe, expect, it } from "vitest";
import { newCall } from "../src/call/record.js";
import { loadConfig } from "../src/config.js";
import { testApp, TWILIO_ENV, type TestApp } from "./app-helpers.js";
import { FakeModel, OWNER, profile, STRANGER } from "./helpers.js";

let current: TestApp | null = null;
const start = async (...args: Parameters<typeof testApp>) => (current = await testApp(...args));
afterEach(async () => {
  await current?.app.close();
  current = null;
});

async function savedCall({ store }: TestApp, businessId: string, visitorId: string | null, id = "call-1") {
  const business = await store.getBusiness(businessId);
  if (!business) throw new Error("No such business");
  const call = newCall({ id, business, channel: "practice", brain: "script", visitorId, now: new Date() });
  await store.saveCall({ ...call, status: "ready" });
  return id;
}

describe("who may call the API", () => {
  it("refuses a missing or wrong token", async () => {
    const { app } = await start();
    const none = await app.inject({ url: "/api/businesses", headers: { "x-owner-id": OWNER } });
    expect(none.statusCode).toBe(401);
    const wrong = await app.inject({ url: "/api/businesses", headers: { authorization: "Bearer nope", "x-owner-id": OWNER } });
    expect(ApiError.parse(wrong.json()).error.code).toBe("unauthorised");
  });

  it.each([
    ["a tunnel", { "x-forwarded-for": "203.0.113.9", host: "127.0.0.1:8787" }, undefined],
    ["a hostile page's own host name", { host: "evil.example" }, undefined],
    ["another machine", { host: "127.0.0.1:8787" }, "192.168.1.20"],
  ])("refuses the local token through %s", async (_name, extra, remoteAddress) => {
    const { app } = await start();
    const headers = { authorization: "Bearer local-dev-only", "x-owner-id": OWNER, ...extra };
    const response = await app.inject({ url: "/api/businesses", headers, remoteAddress });
    expect(response.statusCode).toBe(401);
  });

  it("won't start on a public address without a real token", () => {
    expect(() => loadConfig({ VOICE_PUBLIC_URL: "https://x.example" })).toThrow("INTERNAL_API_TOKEN");
    expect(() => loadConfig({ VOICE_PUBLIC_URL: "https://x.example", INTERNAL_API_TOKEN: "local-dev-only" })).toThrow();
  });

  it("refuses an owner id we didn't make, including the demo owner's", async () => {
    const { api } = await start();
    expect((await api("GET", "/api/businesses", undefined, "pickup-demo-owner")).status).toBe(401);
  });
});

describe("keeping owners apart", () => {
  it("shows a business and its calls only to its owner", async () => {
    const line = await start();
    const created = await line.api("POST", "/api/businesses", { profile: profile() });
    const { id } = Business.parse(created.body);
    const callId = await savedCall(line, id, null);

    expect((await line.api("GET", `/api/calls/${callId}`)).status).toBe(200);
    expect((await line.api("GET", `/api/businesses/${id}/calls`)).body).toHaveLength(1);
    for (const [method, url, body] of [
      ["GET", `/api/businesses/${id}`, undefined],
      ["PUT", `/api/businesses/${id}`, { profile: profile() }],
      ["GET", `/api/businesses/${id}/calls`, undefined],
      ["GET", `/api/calls/${callId}`, undefined],
      ["POST", `/api/calls/${callId}/decision`, { kind: "decline", when: null }],
      ["POST", "/api/practice", { businessId: id }],
    ] as const) {
      expect((await line.api(method, url, body, STRANGER)).status, `${method} ${url}`).toBe(404);
    }
    expect((await line.api("GET", "/api/businesses", undefined, STRANGER)).body).toEqual([]);
  });

  it("lets anyone try the demo but see only their own calls to it", async () => {
    const line = await start();
    await savedCall(line, "demo", OWNER, "mine");
    await savedCall(line, "demo", STRANGER, "theirs");
    await savedCall(line, "demo", null, "a-real-phone-call");
    expect((await line.api("GET", "/api/businesses/demo")).status).toBe(200);
    const calls = (await line.api("GET", "/api/businesses/demo/calls")).body as { id: string }[];
    expect(calls.map((call) => call.id)).toEqual(["mine"]);
    expect((await line.api("GET", "/api/calls/theirs")).status).toBe(404);
    expect((await line.api("GET", "/api/calls/a-real-phone-call")).status).toBe(404);
    expect((await line.api("PUT", "/api/businesses/demo", { profile: profile() })).status).toBe(403);
  });
});

describe("the contract", () => {
  it("answers health and drafts in the agreed shapes", async () => {
    const { api } = await start();
    expect(Health.parse((await api("GET", "/health")).body)).toEqual({ ok: true, brain: "script", phone: false, demoNumber: null, callMe: false, speech: false });
    const draft = await api("POST", "/api/draft", { description: "I'm a carpenter in Pune, ₹300 a visit, no Sundays" });
    expect(DraftResponse.parse(draft.body)).toMatchObject({ brain: "script", profile: { area: "Pune" } });
  });

  it("says which brain drafted when the model fails", async () => {
    const model = new FakeModel([]);
    model.draftProfile = async () => { throw new Error("overloaded"); };
    const { api } = await start({}, { brain: model });
    expect((await api("POST", "/api/draft", { description: "I fix bikes in Austin" })).body).toMatchObject({ brain: "script" });
  });

  it("reports bad input without leaking details", async () => {
    const { api, app } = await start();
    const short = await api("POST", "/api/draft", { description: "hi" });
    expect(short.status).toBe(400);
    ApiError.parse(short.body);
    const zone = await api("POST", "/api/businesses", { profile: { ...profile(), timezone: "Mars/Base" } });
    expect(zone).toMatchObject({ status: 400, body: { error: { code: "bad_request" } } });
    expect((await app.inject({ url: "/nope" })).json()).toMatchObject({ error: { code: "not_found" } });
  });

  it("says plainly that phone calls aren't connected", async () => {
    const { api } = await start();
    const callMe = await api("POST", "/api/call-me", { number: "+14155550123" });
    expect(callMe).toMatchObject({ status: 503, body: { error: { code: "phone_not_connected" } } });
    const token = await api("POST", "/api/voice-token", { businessId: "demo" });
    expect(token.body.error.code).toBe("phone_not_connected");
  });

  it("gives an absolute socket address", async () => {
    const { api } = await start();
    const session = PracticeSession.parse((await api("POST", "/api/practice", { businessId: "demo" })).body);
    expect(session.url).toMatch(/^ws:\/\/127\.0\.0\.1:8787\/practice\?token=[0-9a-f]{48}$/);
  });
});

describe("the owner's decision", () => {
  const decline = { kind: "decline", when: null };

  it("is limited to 40 an hour on practice calls, which no phone limit covers", async () => {
    const line = await start();
    const id = await savedCall(line, "demo", OWNER);
    const decide = async () => (await line.api("POST", `/api/calls/${id}/decision`, decline)).status;
    for (let count = 0; count < 40; count += 1) expect(await decide()).toBe(200);
    expect(await decide()).toBe(429);
  });

  it("waits to be rehearsed when no phone is connected", async () => {
    const line = await start();
    const id = await savedCall(line, "demo", OWNER);
    const body = { kind: "accept", when: new Date(Date.now() + 86_400_000).toISOString() };
    expect((await line.api("POST", `/api/calls/${id}/decision`, body)).body.decision).toMatchObject({ kind: "accept", status: "waiting" });
    expect((await line.api("POST", "/api/practice", { businessId: "demo", callbackFor: id })).status).toBe(200);
  });

  it("refuses a time that has passed, and a call that isn't written up", async () => {
    const line = await start();
    const id = await savedCall(line, "demo", OWNER);
    const past = await line.api("POST", `/api/calls/${id}/decision`, { kind: "accept", when: "2020-01-01T00:00:00Z" });
    expect(past).toMatchObject({ status: 400, body: { error: { code: "past_time" } } });
    await line.store.updateCall(id, (call) => ({ ...call, status: "live" }));
    expect((await line.api("POST", `/api/calls/${id}/decision`, decline)).status).toBe(409);
  });

  it("can't be rehearsed before it's made, or changed once it's done", async () => {
    const line = await start();
    const id = await savedCall(line, "demo", OWNER);
    expect((await line.api("POST", "/api/practice", { businessId: "demo", callbackFor: id })).status).toBe(409);
    await line.api("POST", `/api/calls/${id}/decision`, decline);
    await line.store.updateCall(id, (call) => ({ ...call, decision: call.decision && { ...call.decision, status: "done" } }));
    expect((await line.api("POST", `/api/calls/${id}/decision`, decline)).body.error.code).toBe("already_done");
  });
});

describe("a visitor whose address we aren't told", () => {
  const COSTLY = [
    ["/api/draft", { description: "I fix bikes in Austin" }],
    ["/api/practice", { businessId: "demo" }],
    ["/api/call-me", { number: "+14155550123" }],
    ["/api/voice-token", { businessId: "demo" }],
  ] as const;

  it.each(COSTLY)("can't use %s on a server others can reach", async (url, body) => {
    const line = await start(TWILIO_ENV);
    expect(await line.api("POST", url, body, OWNER, null)).toMatchObject({ status: 400, body: { error: { code: "no_visitor_ip" } } });
    expect((await line.api("POST", url, body, OWNER, "not an address")).status).toBe(400);
    expect((await line.api("POST", url, body)).status).toBe(200);
    expect(line.phone.placed.length).toBeLessThanOrEqual(1);
  });

  it("can't have a customer phoned back either", async () => {
    const line = await start(TWILIO_ENV);
    const id = await savedCall(line, "demo", OWNER);
    await line.store.updateCall(id, (call) => ({ ...call, channel: "phone", callerNumber: "+14155550123" }));
    const refused = await line.api("POST", `/api/calls/${id}/decision`, { kind: "decline", when: null }, OWNER, null);
    expect(refused.body.error.code).toBe("no_visitor_ip");
    expect(line.phone.placed).toEqual([]);
  });

  it("is fine on a server only this machine can reach", async () => {
    const { api } = await start();
    expect((await api("POST", "/api/practice", { businessId: "demo" }, OWNER, null)).status).toBe(200);
  });
});

describe("what a page is told", () => {
  it("never includes a visitor's id, which is all it takes to be them", async () => {
    const line = await start();
    const { id } = (await line.api("POST", "/api/businesses", { profile: profile() })).body;
    const callId = await savedCall(line, id, OWNER);
    const answers = await Promise.all([
      line.api("GET", "/api/businesses"),
      line.api("GET", `/api/businesses/${id}`),
      line.api("PUT", `/api/businesses/${id}`, { profile: profile() }),
      line.api("GET", `/api/businesses/${id}/calls`),
      line.api("GET", `/api/calls/${callId}`),
      line.api("POST", `/api/calls/${callId}/decision`, { kind: "decline", when: null }),
      line.api("POST", "/api/businesses", { profile: profile() }),
    ]);
    expect(answers.map(({ status }) => status)).toEqual(Array(7).fill(200));
    for (const { body } of answers) expect(JSON.stringify(body)).not.toContain(OWNER);
    // They're blanked in the answer only.
    expect((await line.store.getBusiness(id))?.ownerId).toBe(OWNER);
    expect((await line.store.getCall(callId))?.visitorId).toBe(OWNER);
  });

  it.each(["constructor", "__proto__", "toString"])("says there's no such thing as %s", async (id) => {
    const { api } = await start();
    expect((await api("GET", `/api/businesses/${id}`)).status).toBe(404);
    expect((await api("GET", `/api/calls/${id}`)).status).toBe(404);
    expect((await api("POST", "/api/practice", { businessId: id })).status).toBe(404);
  });
});

describe("hourly limits", () => {
  it("stops one visitor after 30 practice calls, and not the next", async () => {
    const { api } = await start();
    const practise = (owner: string) => api("POST", "/api/practice", { businessId: "demo" }, owner);
    for (let count = 0; count < 30; count += 1) expect((await practise(OWNER)).status).toBe(200);
    expect(await practise(OWNER)).toMatchObject({ status: 429, body: { error: { code: "too_many" } } });
    expect((await practise(STRANGER)).status).toBe(200);
  });
});
