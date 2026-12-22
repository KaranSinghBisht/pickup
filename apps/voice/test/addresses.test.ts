import { connect, type AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import { loadConfig } from "../src/config.js";
import { API_TOKEN, testApp, TWILIO_ENV, type TestApp } from "./app-helpers.js";

const HEADER = "fly-client-ip";
const ENV = { ...TWILIO_ENV, CLIENT_IP_HEADER: "Fly-Client-IP" };
const FIRST = "198.51.100.1";
const SECOND = "198.51.100.2";

const cleanUp: (() => unknown)[] = [];
afterEach(async () => {
  for (const undo of cleanUp.splice(0).reverse()) await undo();
});

type Headers = Record<string, string>;
const get = async ({ app }: TestApp, url: string, headers: Headers) => (await app.inject({ method: "GET", url, headers })).statusCode;

/** Asks the same thing many times and counts the refusals. */
async function refusals(line: TestApp, times: number, url: string, headers: (index: number) => Headers): Promise<number> {
  const statuses = await Promise.all(Array.from({ length: times }, (_, index) => get(line, url, headers(index))));
  return statuses.filter((status) => status === 429).length;
}

describe("requests from one address", () => {
  it.each(["/health", "/no-such-page", "/practice"])("are limited, and nobody else notices: %s", async (url) => {
    const line = await testApp(ENV);
    expect(await refusals(line, 150, url, () => ({ [HEADER]: FIRST }))).toBe(30);
    expect(await get(line, "/health", { [HEADER]: SECOND })).toBe(200);
  });

  it("count a whole home network as one", async () => {
    const line = await testApp(ENV);
    expect(await refusals(line, 150, "/health", (index) => ({ [HEADER]: `2001:db8:1:2::${(index + 1).toString(16)}` }))).toBe(30);
  });

  it("are limited when they guess at the token", async () => {
    const line = await testApp(ENV);
    expect(await refusals(line, 150, "/api/businesses", (index) => ({ [HEADER]: FIRST, authorization: `Bearer guess-${index}` }))).toBe(30);
  });

  it("are limited for each visitor of our own website", async () => {
    const line = await testApp(ENV);
    const from = (visitor: string) => ({ [HEADER]: FIRST, authorization: `Bearer ${API_TOKEN}`, "x-visitor-ip": visitor });
    let refused = 0;
    for (let index = 0; index < 300; index += 1) refused += (await get(line, "/health", from(SECOND))) === 429 ? 1 : 0;
    expect(refused).toBe(60);
    expect(await get(line, "/health", from("198.51.100.3"))).toBe(200);
  });

  it("aren't limited for our own website itself, which speaks for every visitor", async () => {
    const line = await testApp(ENV);
    expect(await refusals(line, 300, "/health", () => ({ [HEADER]: FIRST, authorization: `Bearer ${API_TOKEN}` }))).toBe(0);
  });

  it("aren't limited for the host's own health checks, which have no address", async () => {
    expect(await refusals(await testApp(ENV), 300, "/health", () => ({}))).toBe(0);
  });

  it("have more room for Twilio, which brings every phone call", async () => {
    const line = await testApp(ENV);
    const post = async () => (await line.app.inject({ method: "POST", url: "/twilio/voice", headers: { [HEADER]: FIRST } })).statusCode;
    const statuses = await Promise.all(Array.from({ length: 650 }, post));
    expect(statuses.filter((status) => status === 403)).toHaveLength(300);
    expect(statuses.filter((status) => status === 429)).toHaveLength(350);
  });

  it.each(["hello", `${FIRST}, ${SECOND}`, ""])("are limited when the address can't be read: '%s'", async (address) => {
    expect(await refusals(await testApp(ENV), 150, "/health", () => ({ [HEADER]: address }))).toBe(30);
  });

  it("aren't limited by a header nobody told us to trust", async () => {
    expect(await refusals(await testApp(TWILIO_ENV), 300, "/health", () => ({ [HEADER]: FIRST }))).toBe(0);
  });
});

async function dial(port: number, address: string): Promise<{ status: number; socket: WebSocket }> {
  const socket = new WebSocket(`ws://127.0.0.1:${port}/practice?token=nope`, { headers: { [HEADER]: address } });
  cleanUp.push(() => socket.terminate());
  socket.on("error", () => undefined);
  const status = await new Promise<number>((resolve) => {
    socket.once("open", () => resolve(101));
    socket.once("unexpected-response", (_request, response) => resolve(response.statusCode ?? 0));
  });
  return { status, socket };
}

describe("open lines from one address", () => {
  it("are limited, and closing them makes room again", async () => {
    const { app } = await testApp(ENV);
    await app.listen({ port: 0, host: "127.0.0.1" });
    cleanUp.push(() => app.close());
    const { port } = app.server.address() as AddressInfo;
    const dialled = await Promise.all(Array.from({ length: 15 }, () => dial(port, FIRST)));
    expect(dialled.map(({ status }) => status).sort()).toEqual([...Array(12).fill(101), ...Array(3).fill(429)]);
    expect((await dial(port, SECOND)).status).toBe(101);
    // The server hangs up on all of them, because their link is wrong.
    await expect.poll(() => app.websocketServer.clients.size, { timeout: 3_000 }).toBe(0);
    expect((await dial(port, FIRST)).status).toBe(101);
  });
});

/** Sends raw bytes and keeps the connection open. */
async function raw(port: number, lines: string[]) {
  const socket = connect(port, "127.0.0.1");
  cleanUp.push(() => socket.destroy());
  const state = { closed: false, answers: 0, hangUp: () => void socket.destroy() };
  socket.on("error", () => undefined).on("close", () => (state.closed = true)).on("data", () => (state.answers += 1));
  await new Promise<void>((resolve) => socket.once("connect", resolve));
  socket.write(`${lines.join("\r\n")}\r\n\r\n`);
  return state;
}

describe("requests that take up room", () => {
  async function listening() {
    const { app } = await testApp(ENV);
    await app.listen({ port: 0, host: "127.0.0.1" });
    cleanUp.push(() => app.close());
    return { app, port: (app.server.address() as AddressInfo).port };
  }

  it("don't count as open lines unless they are", async () => {
    const { port } = await listening();
    const request = ["GET /health HTTP/1.1", "Host: a", "Connection: keep-alive", "Upgrade: x", `Fly-Client-IP: ${FIRST}`];
    const held = await Promise.all(Array.from({ length: 12 }, () => raw(port, request)));
    await expect.poll(() => held.every(({ answers }) => answers > 0)).toBe(true);
    expect((await dial(port, FIRST)).status).toBe(101);
  });

  it("don't hold their connection once they're answered or refused", async () => {
    const { app, port } = await listening();
    const request = ["GET /health HTTP/1.1", "Host: a", "Connection: keep-alive", `Fly-Client-IP: ${FIRST}`];
    // In two halves, because a Mac queues only 128 new connections. The second half goes over the limit.
    for (let half = 0; half < 2; half += 1) {
      const held = await Promise.all(Array.from({ length: 65 }, () => raw(port, request)));
      await expect.poll(() => held.every(({ closed, answers }) => closed && answers > 0)).toBe(true);
    }
    const open = await new Promise<number>((resolve) => app.server.getConnections((_error, count) => resolve(count)));
    expect(open).toBe(0);
  });

  it("are few at once for each visitor of our own website, and make room again", async () => {
    const { port } = await listening();
    const from = (visitor: string) => [`Fly-Client-IP: ${FIRST}`, `Authorization: Bearer ${API_TOKEN}`, `X-Visitor-IP: ${visitor}`, "Host: a"];
    const unfinished = ["POST /api/practice HTTP/1.1", ...from(SECOND), "Content-Type: application/json", "Content-Length: 100"];
    const status = async (visitor: string) =>
      (await fetch(`http://127.0.0.1:${port}/health`, { headers: Object.fromEntries(from(visitor).slice(0, 3).map((line) => line.split(": ") as [string, string])) })).status;
    const held = await Promise.all(Array.from({ length: 12 }, () => raw(port, unfinished)));
    await expect.poll(() => status(SECOND)).toBe(429);
    expect(await status("198.51.100.3")).toBe(200);
    held.forEach(({ hangUp }) => hangUp());
    await expect.poll(() => status(SECOND)).toBe(200);
  });

  it("are dropped when they never finish, and open lines stay", async () => {
    const { app, port } = await listening();
    expect([app.server.requestTimeout, app.server.headersTimeout]).toEqual([10_000, 5_000]);
    Object.assign(app.server, { requestTimeout: 500, headersTimeout: 300 });
    const line = await raw(port, ["GET /practice?token=nope HTTP/1.1", "Host: a", "Connection: Upgrade", "Upgrade: websocket", "Sec-WebSocket-Version: 13", "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ=="]);
    const post = await raw(port, ["POST /twilio/voice HTTP/1.1", "Host: a", "Content-Type: application/x-www-form-urlencoded", "Content-Length: 100"]);
    expect(line.answers + post.answers).toBeLessThan(3);
    await expect.poll(() => post.closed, { timeout: 4_000 }).toBe(true);
  });
});

describe("the header's name", () => {
  it("is read in lower case, as Node gives it", () => expect(loadConfig(ENV).clientIpHeader).toBe(HEADER));
  it("may be left out", () => expect(loadConfig({ CLIENT_IP_HEADER: "" }).clientIpHeader).toBeNull());
  it("can't be nonsense", () => expect(() => loadConfig({ CLIENT_IP_HEADER: "fly client ip" })).toThrow(/CLIENT_IP_HEADER/));
});
