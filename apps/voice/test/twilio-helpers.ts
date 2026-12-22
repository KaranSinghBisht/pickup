import twilio from "twilio";
import type { WebSocket } from "ws";
import { AUTH_TOKEN, PUBLIC_URL, type TestApp } from "./app-helpers.js";

export const CALLER = "+14155550123";

export const sign = (url: string, params: Record<string, string> = {}) => twilio.getExpectedTwilioSignature(AUTH_TOKEN, url, params);

export async function webhook({ app }: TestApp, path: string, params: Record<string, string>, signature?: string) {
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

export const pathOf = (url: string) => url.replace(PUBLIC_URL, "");

export const ticketIn = (twiml: string) => /name="ticket" value="([0-9a-f]+)"/.exec(twiml)?.[1] ?? "";

export interface Relay {
  socket: WebSocket;
  received: { type: string; token?: string }[];
}

export async function relay({ app }: TestApp, ticket: string, url = `${PUBLIC_URL.replace("https", "wss")}/twilio/relay`): Promise<Relay> {
  const socket = await app.injectWS("/twilio/relay", { headers: { "x-twilio-signature": sign(url) } });
  const received: Relay["received"] = [];
  socket.on("message", (data) => received.push(JSON.parse(data.toString())));
  socket.send(JSON.stringify({ type: "setup", callSid: "CA1", customParameters: { ticket } }));
  return { socket, received };
}
