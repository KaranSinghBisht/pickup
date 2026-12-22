import type { NextRequest } from "next/server";
import { isOurHost, isSameSite } from "@/lib/same-site";
import { callVoiceServer, VoiceServerError } from "@/lib/voice-server";

/** The only calls a browser may make through us. */
const ALLOWED: [method: string, path: RegExp][] = [
  ["POST", /^draft$/],
  ["POST", /^businesses$/],
  ["PUT", /^businesses\/[\w-]{1,64}$/],
  ["GET", /^calls\/[\w-]{1,64}$/],
  ["POST", /^calls\/[\w-]{1,64}\/decision$/],
  ["POST", /^practice$/],
  ["POST", /^voice-token$/],
  ["POST", /^call-me$/],
];
const MAX_BODY = 32_000;

function problem(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } }, { status });
}

function isFromUs(request: NextRequest): boolean {
  const host = request.headers.get("host");
  const place = { onVercel: Boolean(process.env.VERCEL), webOrigin: process.env.WEB_ORIGIN };
  return isOurHost(host, place) && isSameSite(request.method, request.headers.get("origin"), host);
}

async function handle(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const path = (await context.params).path.join("/");
  const allowed = ALLOWED.some(([method, pattern]) => method === request.method && pattern.test(path));
  if (!allowed) return problem(404, "not_found", "That doesn't exist.");
  if (!isFromUs(request)) return problem(403, "wrong_origin", "Open Pickup directly and try again.");
  const body = request.method === "GET" ? undefined : await request.text();
  if (body && body.length > MAX_BODY) return problem(413, "too_long", "That's too long. Shorten it and try again.");
  try {
    const response = await callVoiceServer(`/api/${path}`, { method: request.method, body });
    return new Response(await response.text(), {
      status: response.status,
      headers: { "content-type": "application/json" },
    });
  } catch (error) {
    if (error instanceof VoiceServerError) return problem(error.status, error.code, error.message);
    throw error;
  }
}

export { handle as GET, handle as POST, handle as PUT };
