interface Surroundings {
  onVercel: boolean;
  isDev: boolean;
  forwardedFor: string | null;
}

/**
 * The visitor's address, for the voice server's per-address limits. Vercel's
 * header can be trusted because it replaces whatever the browser sent. While
 * developing, the visitor is this machine. Anywhere else the header could be
 * made up, so there is no answer, and the voice server refuses what costs money.
 */
export function visitorAddress({ onVercel, isDev, forwardedFor }: Surroundings): string | null {
  if (onVercel) return forwardedFor?.split(",")[0]?.trim() || null;
  return isDev ? "127.0.0.1" : null;
}
