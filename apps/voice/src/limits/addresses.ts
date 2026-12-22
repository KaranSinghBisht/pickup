import { isIP } from "node:net";
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { Config } from "../config.js";
import { AppError } from "../errors.js";
import { hasToken, VISITOR_HEADER } from "../http/auth.js";
import { Slots } from "./slots.js";
import { networkOf } from "./visitors.js";
import { SlidingWindow } from "./window.js";

const MINUTE = 60_000;
/** A page opens one connection for each practice call, and nothing else. */
const REQUESTS = 120;
/**
 * Every phone call comes from a few of Twilio's addresses, at about four requests a call. One visitor can
 * have two addresses, IPv4 and IPv6, and both together must stay well under the host's limit on connections.
 */
const PHONE_REQUESTS = 300;
/** What our website may ask on behalf of one visitor. A message page that's waiting asks up to about 90 times a minute. */
const PAGE_REQUESTS = 240;
const PAGE_REQUESTS_AT_ONCE = 12;
const PAGE_REQUESTS_AT_ONCE_OVERALL = 200;
const OPEN_LINES = 12;
const OPEN_LINES_OVERALL = 200;

const tooMany = () => new AppError("too_many", 429, "That's a lot of requests at once. Please try again in a minute.");

/**
 * Null for requests that didn't come through the host's front door, such as its own health checks.
 * Addresses we can't read share one limit, or a visitor could write nonsense and have none.
 */
function addressOf(request: FastifyRequest, header: string): string | null {
  const address = request.headers[header];
  if (address === undefined) return null;
  return typeof address === "string" && isIP(address) ? networkOf(address, 4) : "unreadable";
}

/**
 * Limits what one address can ask of this server. It needs a header that the host
 * in front of us sets itself, because a header the visitor can write limits nobody.
 * Our own website carries the token and asks on behalf of its visitors, so those count by the address it passes on.
 */
export function limitAddresses(app: FastifyInstance, config: Config): void {
  const { clientIpHeader: header } = config;
  if (!header) return;
  const requests = new SlidingWindow(REQUESTS, MINUTE);
  const phoneRequests = new SlidingWindow(PHONE_REQUESTS, MINUTE);
  const lines = new Slots(OPEN_LINES, OPEN_LINES_OVERALL);
  const pages = new SlidingWindow(PAGE_REQUESTS, MINUTE);
  const pagesAtOnce = new Slots(PAGE_REQUESTS_AT_ONCE, PAGE_REQUESTS_AT_ONCE_OVERALL);

  app.addHook("onRequest", async (request, reply) => {
    const address = addressOf(request, header);
    if (address === null) return;
    // An answered request, even a refused one, would otherwise hold its connection for over a minute.
    reply.header("connection", "close");
    if (hasToken(request, config)) {
      const visitor = addressOf(request, VISITOR_HEADER);
      if (visitor === null) return;
      const finish = pages.take(visitor) ? pagesAtOnce.take(visitor) : null;
      if (!finish) throw tooMany();
      reply.raw.once("close", finish);
      return;
    }
    // Lines from Twilio are signed, which is checked before they open.
    const isPhone = request.routeOptions.url?.startsWith("/twilio/") ?? false;
    if (!(isPhone ? phoneRequests : requests).take(address)) throw tooMany();
    if (isPhone || !request.ws) return;
    const leave = lines.take(address);
    if (!leave) throw tooMany();
    request.raw.socket.once("close", leave);
  });
}
