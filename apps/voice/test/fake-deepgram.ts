import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { WebSocketServer, type WebSocket } from "ws";

/** Stands in for Deepgram, answering in the shapes its docs show. */
export async function fakeDeepgram() {
  const spoken: { url: URL; authorization?: string; body: unknown }[] = [];
  const lines: { url: URL; authorization?: string; socket: WebSocket; bytes: number; told: string[] }[] = [];
  const answer: { status: number; delayMs: number; sound: Buffer | null } = { status: 200, delayMs: 0, sound: null };
  const busy = { now: 0, most: 0 };
  const urlOf = (request: IncomingMessage) => new URL(request.url ?? "/", "http://deepgram.test");

  const server = createServer(async (request, response) => {
    const pieces: Buffer[] = [];
    for await (const piece of request) pieces.push(piece as Buffer);
    const body = JSON.parse(Buffer.concat(pieces).toString()) as { text: string };
    spoken.push({ url: urlOf(request), authorization: request.headers.authorization, body });
    busy.most = Math.max(busy.most, ++busy.now);
    await new Promise((resolve) => setTimeout(resolve, answer.delayMs));
    busy.now -= 1;
    response.writeHead(answer.status).end(answer.status === 200 ? (answer.sound ?? `sound of ${body.text}`) : JSON.stringify({ err_msg: body.text }));
  });
  const sockets = new WebSocketServer({ server });
  sockets.on("connection", (socket, request) => {
    const line = { url: urlOf(request), authorization: request.headers.authorization, socket, bytes: 0, told: [] as string[] };
    lines.push(line);
    socket.on("message", (data, isBinary) => {
      if (isBinary) { line.bytes += (data as Buffer).length; return; }
      const { type } = JSON.parse(data.toString()) as { type: string };
      line.told.push(type);
      if (type === "CloseStream") socket.close(1000);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    spoken, lines, answer,
    /** The most sentences it was ever asked for at the same moment. */
    busiest: () => busy.most,
    close: () => { sockets.clients.forEach((client) => client.terminate()); sockets.close(); server.close(); },
  };
}

export const results = (transcript: string, { final = false, ends = false, language = "en" } = {}) => ({
  type: "Results",
  channel_index: [0, 1],
  is_final: final,
  speech_final: ends,
  channel: { alternatives: [{ transcript, confidence: 0.98, words: transcript.split(" ").map((word) => ({ word, language })) }] },
});
