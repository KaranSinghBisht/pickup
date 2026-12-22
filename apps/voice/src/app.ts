import formbody from "@fastify/formbody";
import websocket from "@fastify/websocket";
import type { Health } from "@pickup/core";
import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import type { Brain } from "./brain/brain.js";
import { Calls } from "./call/calls.js";
import type { Log } from "./call/session.js";
import type { Config } from "./config.js";
import { requireToken } from "./http/auth.js";
import { addErrorHandling } from "./http/errors.js";
import { addBusinessRoutes } from "./http/routes/businesses.js";
import { addCallRoutes } from "./http/routes/calls.js";
import type { Services } from "./http/services.js";
import { limitAddresses } from "./limits/addresses.js";
import type { DailyLimits } from "./limits/daily.js";
import { OneTimeTokens } from "./limits/one-time.js";
import { limitFrames } from "./limits/sockets.js";
import { VisitorLimits } from "./limits/visitors.js";
import { PracticePlaces } from "./practice/places.js";
import { addPracticeRoutes, PRACTICE_TOKEN_MS, type PracticeTicket } from "./practice/routes.js";
import type { Speech } from "./speech/speech.js";
import type { Store } from "./store/store.js";
import { PhoneLine } from "./twilio/phone-line.js";
import type { Phone } from "./twilio/phone.js";
import { addTwilioRoutes } from "./twilio/routes.js";

const BODY_LIMIT = 128 * 1024;
const MESSAGE_LIMIT = 16 * 1024;
/** One message may come in pieces, which our own limit only counts as one. */
const MAX_FRAGMENTS = 32;
/**
 * A request that never finishes holds a connection, and enough of them keep real phone calls out.
 * Both limits are needed: Node swaps them when the one for headers is longer. Open calls aren't affected.
 */
const REQUEST_TIMEOUT_MS = 10_000;
const HTTP = { headersTimeout: 5_000, connectionsCheckingInterval: 1_000 };

export interface AppDeps {
  config: Config;
  store: Store;
  brain: Brain;
  /** Takes over whenever the main brain fails or its budget runs out. */
  backup: Brain;
  limits: DailyLimits;
  phone: Phone | null;
  speech?: Speech | null;
  logger?: FastifyServerOptions["logger"];
  speakingMs?: (text: string) => number;
  now?: () => Date;
}

function phoneLine({ config, store, limits, phone }: AppDeps, log: Log): PhoneLine | null {
  const { twilio, publicUrl, callMePrefixes: prefixes } = config;
  return twilio && publicUrl && phone ? new PhoneLine({ twilio, publicUrl, prefixes, phone, store, limits, log }) : null;
}

function addHealth(app: FastifyInstance, { brain, line, config, speech }: Services): void {
  app.get("/health", async (): Promise<Health> => ({
    ok: true,
    brain: brain.kind,
    phone: line !== null,
    demoNumber: line && config.twilio ? config.twilio.demoNumber : null,
    callMe: line !== null && config.callMe,
    speech: speech !== null,
  }));
}

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  const { config, store, brain, backup, limits, speech = null, logger = false, speakingMs, now = () => new Date() } = deps;
  const app = Fastify({ logger, bodyLimit: BODY_LIMIT, requestTimeout: REQUEST_TIMEOUT_MS, http: HTTP });
  const calls = new Calls({ config, store, brain, backup, limits, log: app.log, speakingMs, now });
  const line = phoneLine(deps, app.log);
  const practice = new OneTimeTokens<PracticeTicket>(PRACTICE_TOKEN_MS);
  const practising = new PracticePlaces();
  const visitors = new VisitorLimits();
  const services: Services = { config, store, brain, backup, calls, visitors, practice, practising, limits, speech, line, now };

  addErrorHandling(app);
  await app.register(formbody);
  await app.register(websocket, { options: { maxPayload: MESSAGE_LIMIT, maxFragments: MAX_FRAGMENTS } });
  app.websocketServer.on("connection", limitFrames);
  limitAddresses(app, config);
  app.addHook("onRequest", async (request) => {
    if (request.routeOptions.url?.startsWith("/api/")) requireToken(request, config);
  });
  // Write up live calls before their sockets are dropped.
  app.addHook("preClose", () => calls.closeAll());

  addHealth(app, services);
  addBusinessRoutes(app, services);
  addCallRoutes(app, services);
  addPracticeRoutes(app, services);
  if (line && config.publicUrl) addTwilioRoutes(app, services, line, config.publicUrl);
  return app;
}
