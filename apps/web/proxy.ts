import { NextResponse, type NextRequest } from "next/server";
import { contentSecurityPolicy, NONCE_HEADER } from "@/lib/csp";
import { isOwnerId, OWNER_COOKIE, OWNER_HEADER } from "@/lib/owner";

const VOICE_URL = process.env.VOICE_PUBLIC_URL || process.env.VOICE_INTERNAL_URL || "http://127.0.0.1:8787";
const ONE_YEAR = 60 * 60 * 24 * 365;

/**
 * Gives each browser a private random id, so people can set up a line and see
 * their own calls before creating an account. Also limits what each page may load.
 */
export function proxy(request: NextRequest) {
  const saved = request.cookies.get(OWNER_COOKIE)?.value;
  const ownerId = isOwnerId(saved) ? saved : crypto.randomUUID();
  const headers = new Headers(request.headers);
  headers.set(OWNER_HEADER, ownerId);
  const nonce = crypto.randomUUID();
  const policy = contentSecurityPolicy({ nonce, voiceUrl: VOICE_URL, isDev: process.env.NODE_ENV === "development" });
  // Next.js reads the nonce from the request and puts it on its own scripts.
  headers.set(NONCE_HEADER, nonce);
  headers.set("content-security-policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("content-security-policy", policy);
  if (saved !== ownerId) {
    response.cookies.set(OWNER_COOKIE, ownerId, {
      httpOnly: true,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      path: "/",
      maxAge: ONE_YEAR,
    });
  }
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|icon.svg|landing/).*)"] };
