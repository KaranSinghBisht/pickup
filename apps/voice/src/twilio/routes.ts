import type { FastifyInstance, FastifyRequest } from "fastify";
import type { WebSocket } from "ws";
import { z } from "zod";
import type { CallEvent, Wire } from "../call/messages.js";
import { bindSocket } from "../call/socket.js";
import { AppError } from "../errors.js";
import type { Services } from "../http/services.js";
import type { PhoneLine } from "./phone-line.js";
import { isTwilioSocket, isTwilioWebhook } from "./signature.js";
import { hangupTwiml } from "./twiml.js";

const Incoming = z.object({ From: z.string().max(200), To: z.string().max(200).default("") });
const PlacedQuery = z.object({ call: z.string().min(1).max(64) });
const Answered = z.object({ AnsweredBy: z.string().max(50).default("unknown") });
/** Seconds since the call was answered. A call nobody answered may leave it out. */
const Ended = z.object({ CallDuration: z.coerce.number().min(0).catch(0) });

/** Twilio drops the call after ten messages it doesn't know, so it only ever gets these two. */
function toRelayMessage(event: CallEvent): object | null {
  if (event.type === "end") return { type: "end" };
  if (event.type !== "text") return null;
  const { token, last, interruptible } = event;
  // No "lang": in multi mode Twilio works it out from the words, and an unknown one ends in silence.
  return { type: "text", token, last, interruptible };
}

function relayWire(socket: WebSocket): Wire {
  return {
    send(event) {
      const message = toRelayMessage(event);
      if (message && socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
    },
  };
}

const signatureOf = (request: FastifyRequest) => {
  const header = request.headers["x-twilio-signature"];
  return typeof header === "string" ? header : undefined;
};
const rejected = () => new AppError("bad_signature", 403, "This request isn't allowed.");

export function addTwilioRoutes(app: FastifyInstance, services: Services, line: PhoneLine, publicUrl: string): void {
  const authToken = services.config.twilio?.authToken ?? "";

  const fromTwilio = async (request: FastifyRequest) => {
    const params = (request.body ?? {}) as Record<string, unknown>;
    if (!isTwilioWebhook(authToken, signatureOf(request), `${publicUrl}${request.raw.url}`, params)) throw rejected();
  };

  app.post("/twilio/voice", { preHandler: fromTwilio }, async (request, reply) => {
    const { From, To } = Incoming.parse(request.body);
    return reply.type("text/xml").send(await line.answer(From, To));
  });

  app.post("/twilio/answered", { preHandler: fromTwilio }, async (request, reply) => {
    const { AnsweredBy } = Answered.parse(request.body);
    return reply.type("text/xml").send(await line.answered(PlacedQuery.parse(request.query).call, AnsweredBy));
  });

  app.post("/twilio/status", { preHandler: fromTwilio }, async (request, reply) => {
    await line.ended(PlacedQuery.parse(request.query).call, Ended.parse(request.body).CallDuration);
    return reply.status(204).send();
  });

  app.post("/twilio/ended", { preHandler: fromTwilio }, async (_request, reply) => reply.type("text/xml").send(hangupTwiml()));

  app.route({
    method: "GET",
    url: "/twilio/relay",
    preValidation: async (request) => {
      if (!isTwilioSocket(authToken, signatureOf(request), publicUrl, "/twilio/relay")) throw rejected();
    },
    handler: async () => {
      throw rejected();
    },
    wsHandler: (socket, request) =>
      bindSocket(
        socket,
        (setup) => startRelayed(services, line, relayWire(socket), setup.customParameters?.ticket, setup.callSid),
        request.log,
      ),
  });
}

async function startRelayed(
  { store, calls }: Services,
  line: PhoneLine,
  wire: Wire,
  ticketId: string | undefined,
  callSid: string | undefined,
) {
  const ticket = ticketId ? await line.connect(ticketId) : null;
  const business = ticket && (await store.getBusiness(ticket.businessId));
  if (!business) return null;
  const parent = ticket.parentId ? await store.getCall(ticket.parentId) : null;
  const { channel, callerNumber, visitorId, admission } = ticket;
  return calls.start({
    business,
    channel,
    callerNumber,
    visitorId,
    twilioCallSid: callSid ?? null,
    wire,
    admission,
    parent: parent?.decision ? { ...parent, decision: parent.decision } : null,
  });
}
