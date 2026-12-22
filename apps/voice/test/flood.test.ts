import { connect, type AddressInfo, type Socket } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { Deepgram } from "../src/speech/deepgram.js";
import { testApp } from "./app-helpers.js";
import { fakeDeepgram } from "./fake-deepgram.js";

const TEXT = 0x81;
const SOUND = 0x82;
const PING = 0x89;
const FIRST_PIECE = 0x01;
const NEXT_PIECE = 0x00;
/** Well under the 30 seconds a polite close would wait. */
const SOON_MS = 3_000;

const cleanUp: (() => unknown)[] = [];
afterEach(async () => {
  for (const undo of cleanUp.splice(0).reverse()) await undo();
});

const frame = (type: number, body = "") => Buffer.concat([Buffer.from([type, 0x80 | body.length, 0, 0, 0, 0]), Buffer.from(body)]);

async function server() {
  const deepgram = await fakeDeepgram();
  cleanUp.push(deepgram.close);
  const line = await testApp({}, { speech: new Deepgram("key", deepgram.url) });
  await line.app.listen({ port: 0, host: "127.0.0.1" });
  cleanUp.push(() => line.app.close());
  const { port } = line.app.server.address() as AddressInfo;
  const practice = async () => {
    const { body } = await line.api("POST", "/api/practice", { businessId: "demo" });
    const { pathname, search } = new URL(body.url);
    return pathname + search;
  };
  return { port, practice, open: () => line.app.websocketServer.clients.size };
}

/** A line that never answers the goodbye, which a browser always does. */
async function rudeLine(port: number, path: string): Promise<Socket> {
  const socket = connect(port, "127.0.0.1");
  cleanUp.push(() => socket.destroy());
  socket.on("error", () => undefined);
  const headers = ["Host: 127.0.0.1", "Upgrade: websocket", "Connection: Upgrade", "Sec-WebSocket-Version: 13", "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ=="];
  socket.write(`GET ${path} HTTP/1.1\r\n${headers.join("\r\n")}\r\n\r\n`);
  await new Promise((resolve) => socket.once("data", resolve));
  return socket.resume();
}

const flood = (socket: Socket, type: number, body = "") => socket.write(Buffer.concat(Array<Buffer>(5_000).fill(frame(type, body))));

describe("a line that floods the server and ignores the goodbye", () => {
  it.each([["words", TEXT, "{}"], ["sound", SOUND, ""], ["pings", PING, ""]] as const)("is dropped in a practice call: %s", async (_, type, body) => {
    const { port, practice, open } = await server();
    const socket = await rudeLine(port, await practice());
    socket.write(frame(TEXT, '{"type":"setup"}'));
    flood(socket, type, body);
    await expect.poll(open, { timeout: SOON_MS }).toBe(0);
  });

  it("is dropped when it sends one message in too many pieces", async () => {
    const { port, open } = await server();
    const socket = await rudeLine(port, "/health");
    socket.write(Buffer.concat([frame(FIRST_PIECE), ...Array<Buffer>(40).fill(frame(NEXT_PIECE))]));
    await expect.poll(open, { timeout: SOON_MS }).toBe(0);
  });

  it.each(["/practice?token=nope", "/health"])("is dropped without a call: %s", async (path) => {
    const { port, open } = await server();
    flood(await rudeLine(port, path), TEXT, "{}");
    await expect.poll(open, { timeout: SOON_MS }).toBe(0);
  });
});
