import { createHash, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import type { FastifyRequest } from "fastify";
import { z } from "zod";
import type { Config } from "../config.js";
import { AppError } from "../errors.js";
import type { Visitor } from "../limits/visitors.js";

const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const FORWARDED = ["forwarded", "x-forwarded-for", "x-forwarded-host", "x-real-ip", "cf-connecting-ip"];

/** In which our website passes on its visitor's address. */
export const VISITOR_HEADER = "x-visitor-ip";

const digest = (text: string) => createHash("sha256").update(text).digest();

/**
 * With no real token set, the well-known local one works, so only this machine
 * may use it. A tunnel also arrives from this machine, but adds forwarding
 * headers; a hostile web page may too, but under its own host name.
 */
function isThisMachine(request: FastifyRequest): boolean {
  const host = (request.headers.host ?? "").replace(/:\d+$/, "");
  const cameThroughProxy = FORWARDED.some((name) => request.headers[name] !== undefined);
  return LOOPBACK.has(request.ip) && LOCAL_HOSTS.has(host) && !cameThroughProxy;
}

/** True for our own website, which is the only one that knows the token. */
export function hasToken(request: FastifyRequest, config: Config): boolean {
  const given = request.headers.authorization?.replace(/^Bearer /, "") ?? "";
  const matches = timingSafeEqual(digest(given), digest(config.apiToken));
  return matches && (!config.loopbackOnly || isThisMachine(request));
}

export function requireToken(request: FastifyRequest, config: Config): void {
  if (!hasToken(request, config)) throw new AppError("unauthorised", 401, "This request isn't allowed.");
}

/**
 * For anything that costs money or storage. The limits per address only work if the web app
 * tells us the address, so on a server others can reach, going without is refused.
 */
export function countedVisitor(request: FastifyRequest, config: Config): Visitor {
  const visitor = visitorOf(request);
  if (visitor.ip === null && !config.loopbackOnly) {
    throw new AppError("no_visitor_ip", 400, "This is switched off, because the site isn't passing on its visitors' addresses.");
  }
  return visitor;
}

/** The website gives each visitor a random id. Its format also rules out our own fixed ids. */
const OwnerId = z.uuid();

export function visitorOf(request: FastifyRequest): Visitor {
  const owner = OwnerId.safeParse(request.headers["x-owner-id"]);
  if (!owner.success) throw new AppError("no_owner", 401, "Reload the page and try again.");
  const ip = request.headers[VISITOR_HEADER];
  return { ownerId: owner.data, ip: typeof ip === "string" && isIP(ip) ? ip : null };
}
