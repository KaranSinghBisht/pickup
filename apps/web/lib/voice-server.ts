import "server-only";
import { headers } from "next/headers";
import { ApiError, Business, CallRecord, Health } from "@pickup/core";
import { z } from "zod";
import { isOwnerId, OWNER_HEADER } from "@/lib/owner";

const BASE_URL = process.env.VOICE_INTERNAL_URL ?? "http://127.0.0.1:8787";
const TOKEN = process.env.INTERNAL_API_TOKEN || "local-dev-only";
const TIMEOUT_MS = 45_000;

export class VoiceServerError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

async function ownerId(): Promise<string> {
  const id = (await headers()).get(OWNER_HEADER);
  if (!isOwnerId(id)) throw new VoiceServerError(401, "no_owner", "Reload the page and try again.");
  return id;
}

/**
 * The visitor's address, for the voice server's per-address limits. Only Vercel's
 * header is trusted: it replaces whatever the browser sent. Anywhere else a
 * visitor could make one up, so we send none.
 */
async function visitorIp(): Promise<string | null> {
  if (!process.env.VERCEL) return null;
  return (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || null;
}

/** Sends one request to the voice server on behalf of the current visitor. */
export async function callVoiceServer(path: string, init: { method?: string; body?: string } = {}): Promise<Response> {
  const requestHeaders: Record<string, string> = {
    authorization: `Bearer ${TOKEN}`,
    "x-owner-id": await ownerId(),
  };
  const ip = await visitorIp();
  if (ip) requestHeaders["x-visitor-ip"] = ip;
  if (init.body !== undefined) requestHeaders["content-type"] = "application/json";
  try {
    return await fetch(new URL(path, BASE_URL), {
      ...init,
      headers: requestHeaders,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (cause) {
    throw new VoiceServerError(503, "unreachable", "Pickup's voice server isn't answering. Check that it's running, then try again.");
  }
}

async function read<T>(path: string, schema: z.ZodType<T>): Promise<T> {
  const response = await callVoiceServer(path);
  const body: unknown = await response.json().catch(() => null);
  if (response.ok) return schema.parse(body);
  const problem = ApiError.safeParse(body);
  if (problem.success) throw new VoiceServerError(response.status, problem.data.error.code, problem.data.error.message);
  throw new VoiceServerError(response.status, "unknown", "Something went wrong loading this. Try again.");
}

async function readOrNull<T>(path: string, schema: z.ZodType<T>): Promise<T | null> {
  try {
    return await read(path, schema);
  } catch (error) {
    if (error instanceof VoiceServerError && error.status === 404) return null;
    throw error;
  }
}

export const getHealth = () => read("/health", Health);
export const listBusinesses = () => read("/api/businesses", z.array(Business));
export const getBusiness = (id: string) => readOrNull(`/api/businesses/${encodeURIComponent(id)}`, Business);
export const getCall = (id: string) => readOrNull(`/api/calls/${encodeURIComponent(id)}`, CallRecord);
export const listCalls = (businessId: string) =>
  read(`/api/businesses/${encodeURIComponent(businessId)}/calls`, z.array(CallRecord));
