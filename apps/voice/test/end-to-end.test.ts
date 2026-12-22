import { CallRecord, PracticeEvent, PracticeSession } from "@pickup/core";
import { afterEach, expect, it } from "vitest";
import WebSocket from "ws";
import { testApp, type TestApp } from "./app-helpers.js";
import { OWNER, waitFor } from "./helpers.js";

let current: TestApp | null = null;
afterEach(async () => {
  await current?.app.close();
  current = null;
});

/** Speaks to the server only the way the web app does: fetch, then a real socket. */
async function visit() {
  current = await testApp();
  await current.app.listen({ port: 0, host: "127.0.0.1" });
  const address = current.app.server.address();
  if (!address || typeof address === "string") throw new Error("No port");
  const base = `http://127.0.0.1:${address.port}`;
  const headers = { authorization: "Bearer local-dev-only", "x-owner-id": OWNER, "content-type": "application/json" };
  const post = async (path: string, body: object) =>
    (await fetch(`${base}${path}`, { method: "POST", headers, body: JSON.stringify(body) })).json();
  const readCall = async (id: string) => CallRecord.parse(await (await fetch(`${base}/api/calls/${id}`, { headers })).json());
  return { post, readCall };
}

function dial(url: string, origin = "http://localhost:3000") {
  const socket = new WebSocket(url, { origin });
  const events: PracticeEvent[] = [];
  socket.on("message", (data) => events.push(PracticeEvent.parse(JSON.parse(data.toString()))));
  const closed = new Promise<number>((resolve) => socket.on("close", resolve));
  const opened = new Promise<void>((resolve, reject) => {
    socket.on("open", resolve);
    socket.on("error", reject);
  });
  const send = (message: object) => socket.send(JSON.stringify(message));
  const replies = () => events.filter((event) => event.type === "text" && event.last).length;
  const say = async (voicePrompt: string, lang = "en-US") => {
    const before = replies();
    send({ type: "prompt", voicePrompt, lang, last: true });
    await waitFor(() => replies() > before);
  };
  return { socket, events, opened, closed, send, say };
}

const SETUP = { type: "setup", sessionId: "practice", callSid: "practice", customParameters: {} };

it("takes a practice call, writes it up, and phones the customer back", async () => {
  const { post, readCall } = await visit();
  const { url, callId } = PracticeSession.parse(await post("/api/practice", { businessId: "demo" }));
  const call = dial(url);
  await call.opened;
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(call.events).toEqual([]); // Nothing is said before the page is ready to listen.
  call.send(SETUP);
  await waitFor(() => call.events.length >= 3);
  for (const words of ["My kitchen sink is leaking", "78704, South Austin", "Today please", "Maria"]) await call.say(words);
  call.socket.close(1000);

  await waitFor(async () => (await readCall(callId)).status === "ready");
  const record = await readCall(callId);
  expect(record).toMatchObject({ channel: "practice", visitorId: OWNER, brain: "script", endReason: "caller_hung_up" });
  expect(record.lead).toMatchObject({ callerName: "Maria", job: "My kitchen sink is leaking", area: "78704, South Austin" });

  await post(`/api/calls/${callId}/decision`, { kind: "accept", when: new Date(Date.now() + 86_400_000).toISOString() });
  const callback = PracticeSession.parse(await post("/api/practice", { businessId: "demo", callbackFor: callId }));
  const back = dial(callback.url);
  await back.opened;
  back.send(SETUP);
  await waitFor(() => back.events.length >= 2);
  back.send({ type: "prompt", voicePrompt: "Yes, that works for me", lang: "en-US", last: true });
  expect(await back.closed).toBe(1000);
  expect(back.events.at(-1)).toEqual({ type: "end" });
  await waitFor(async () => (await readCall(callId)).decision?.status === "done");
  expect((await readCall(callId)).decision).toMatchObject({ outcome: "agreed", callbackCallId: callback.callId });
});

it("won't reuse a practice link, or open one for another website", async () => {
  const { post } = await visit();
  const { url } = PracticeSession.parse(await post("/api/practice", { businessId: "demo" }));
  await expect(dial(url, "https://evil.example").opened).rejects.toThrow("403");
  const first = dial(url);
  await first.opened;
  const second = dial(url);
  expect(await second.closed).toBe(1008);
  expect(second.events).toMatchObject([{ type: "problem" }]);
  first.socket.close();
});
