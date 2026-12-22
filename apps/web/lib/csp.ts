export const NONCE_HEADER = "x-nonce";

interface CspOptions {
  nonce: string;
  /** Where the voice server is reached: practice calls open a socket to it. */
  voiceUrl: string;
  isDev: boolean;
}

/** What a page may load and talk to. Only scripts carrying this request's nonce run. */
export function contentSecurityPolicy({ nonce, voiceUrl, isDev }: CspOptions): string {
  const socket = new URL(voiceUrl).origin.replace(/^http/, "ws");
  // React's development tools need eval, and its hot reload adds styles without a nonce.
  const script = `'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`;
  const style = isDev ? "'self' 'unsafe-inline'" : `'self' 'nonce-${nonce}'`;
  return [
    "default-src 'self'",
    `script-src ${script}`,
    `style-src ${style}`,
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self' ${socket}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
