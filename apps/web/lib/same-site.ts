/**
 * Whether a request came from our own pages. Browsers send no Origin on plain
 * reads, and the word "null" from sandboxed frames, which is never us.
 */
export function isSameSite(method: string, origin: string | null, host: string | null): boolean {
  if (origin === null) return method === "GET";
  return URL.canParse(origin) && new URL(origin).host === host;
}
