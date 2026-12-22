import { PracticeRequest, type PracticeEvent, type PracticeSession } from "@pickup/core";
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { WebSocket } from "ws";
import { requireDecided } from "../call/decisions.js";
import type { CallEvent, Wire } from "../call/messages.js";
import { newCallId } from "../call/record.js";
import { bindSocket } from "../call/socket.js";
import type { Config } from "../config.js";
import { AppError, notFound } from "../errors.js";
import { openBusiness, openCall } from "../http/access.js";
import { visitorOf } from "../http/auth.js";
import type { Services } from "../http/services.js";

export interface PracticeTicket {
  callId: string;
  businessId: string;
  visitorId: string;
  parentId: string | null;
}

export const PRACTICE_TOKEN_MS = 60_000;
const NORMAL = 1000;
const POLICY_VIOLATION = 1008;

function toPracticeEvent(event: CallEvent): PracticeEvent {
  if (event.type !== "text") return event;
  const { token, last, lang } = event;
  return { type: "text", token, last, lang };
}

function practiceWire(socket: WebSocket): Wire {
  return {
    send(event) {
      if (socket.readyState !== socket.OPEN) return;
      socket.send(JSON.stringify(toPracticeEvent(event)));
      if (event.type === "end") socket.close(NORMAL);
    },
  };
}

function isAllowedOrigin(origin: string | undefined, config: Config): boolean {
  // Browsers always send an origin. Anything else still needs the one-time token.
  if (origin === undefined || origin === config.webOrigin) return true;
  return config.loopbackOnly && /^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(origin);
}

function socketAddress(config: Config, request: FastifyRequest): string {
  return config.publicUrl ? config.publicUrl.replace(/^https:/, "wss:") : `ws://${request.headers.host}`;
}

/** Practice calls: the same session as a phone call, carried by a web page instead of Twilio. */
export function addPracticeRoutes(app: FastifyInstance, services: Services): void {
  const { config, store, visitors, practice } = services;

  app.post("/api/practice", async (request): Promise<PracticeSession> => {
    const visitor = visitorOf(request);
    const { businessId, callbackFor } = PracticeRequest.parse(request.body);
    const business = await openBusiness(store, businessId, visitor.ownerId);
    if (callbackFor) {
      const { call } = await openCall(store, callbackFor, visitor.ownerId);
      if (call.businessId !== business.id) throw notFound("call");
      requireDecided(call);
    }
    visitors.takePractice(visitor);
    const callId = newCallId();
    const token = practice.issue({ callId, businessId, visitorId: visitor.ownerId, parentId: callbackFor ?? null });
    return { url: `${socketAddress(config, request)}/practice?token=${token}`, callId };
  });

  app.route({
    method: "GET",
    url: "/practice",
    preValidation: async (request) => {
      if (!isAllowedOrigin(request.headers.origin, config)) throw new AppError("wrong_origin", 403, "Open Pickup directly and try again.");
    },
    handler: async () => {
      throw notFound("page");
    },
    wsHandler: (socket, request) => connect(services, socket, request),
  });
}

function connect(services: Services, socket: WebSocket, request: FastifyRequest): void {
  const { token } = request.query as { token?: unknown };
  const ticket = typeof token === "string" ? services.practice.take(token) : null;
  if (!ticket) {
    const expired: PracticeEvent = { type: "problem", message: "This practice call has expired. Start a new one." };
    socket.send(JSON.stringify(expired));
    socket.close(POLICY_VIOLATION, "Expired");
    return;
  }
  bindSocket(socket, () => startPractice(services, ticket, practiceWire(socket)), request.log);
}

async function startPractice({ store, calls }: Services, ticket: PracticeTicket, wire: Wire) {
  const business = await store.getBusiness(ticket.businessId);
  const parent = ticket.parentId ? await store.getCall(ticket.parentId) : null;
  if (!business || (ticket.parentId && !parent)) return null;
  return calls.start({
    id: ticket.callId,
    business,
    channel: "practice",
    visitorId: ticket.visitorId,
    wire,
    admission: null,
    // Checked again: another tab may have started the same callback since the token was made.
    parent: parent && requireDecided(parent),
  });
}
