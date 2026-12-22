/**
 * Whether a request came from our own pages. Browsers send no Origin on plain
 * reads, and the word "null" from sandboxed frames, which is never us.
 */
export function isSameSite(method: string, origin: string | null, host: string | null): boolean {
  if (origin === null) return method === "GET";
  return URL.canParse(origin) && new URL(origin).host === host;
}

const THIS_MACHINE = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/;

/**
 * Whether we're being reached by a name of ours. A hostile page can point its own
 * name at this machine, and then its Origin and Host agree. Vercel only passes on
 * requests for our own names, so there it can't happen.
 */
export function isOurHost(host: string | null, { onVercel, webOrigin }: { onVercel: boolean; webOrigin: string | undefined }): boolean {
  if (onVercel) return true;
  if (host === null) return false;
  return THIS_MACHINE.test(host) || (webOrigin !== undefined && URL.canParse(webOrigin) && new URL(webOrigin).host === host);
}
