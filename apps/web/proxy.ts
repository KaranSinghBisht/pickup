import { NextResponse, type NextRequest } from "next/server";
import { isOwnerId, OWNER_COOKIE, OWNER_HEADER } from "@/lib/owner";

const ONE_YEAR = 60 * 60 * 24 * 365;

/**
 * Gives each browser a private random id, so people can set up a line and see
 * their own calls before creating an account.
 */
export function proxy(request: NextRequest) {
  const saved = request.cookies.get(OWNER_COOKIE)?.value;
  const ownerId = isOwnerId(saved) ? saved : crypto.randomUUID();
  const headers = new Headers(request.headers);
  headers.set(OWNER_HEADER, ownerId);
  const response = NextResponse.next({ request: { headers } });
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

export const config = { matcher: ["/((?!_next/static|_next/image|icon.svg).*)"] };
