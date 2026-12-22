import type { AddressInfo } from "node:net";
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

  it("aren't limited for our own website, which speaks for every visitor", async () => {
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
    expect(statuses.filter((status) => status === 403)).toHaveLength(600);
    expect(statuses.filter((status) => status === 429)).toHaveLength(50);
  });

  it("aren't limited by a header nobody told us to trust", async () => {
    expect(await refusals(await testApp(TWILIO_ENV), 300, "/health", () => ({ [HEADER]: FIRST }))).toBe(0);
  });
});

describe("open lines from one address", () => {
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

describe("the header's name", () => {
  it("is read in lower case, as Node gives it", () => expect(loadConfig(ENV).clientIpHeader).toBe(HEADER));
  it("may be left out", () => expect(loadConfig({ CLIENT_IP_HEADER: "" }).clientIpHeader).toBeNull());
  it("can't be nonsense", () => expect(() => loadConfig({ CLIENT_IP_HEADER: "fly client ip" })).toThrow(/CLIENT_IP_HEADER/));
});
