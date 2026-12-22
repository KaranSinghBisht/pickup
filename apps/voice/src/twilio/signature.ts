import twilio from "twilio";

/** Checks that a webhook really came from Twilio. */
export function isTwilioWebhook(
  authToken: string,
  signature: string | undefined,
  url: string,
  params: Record<string, unknown>,
): boolean {
  return signature !== undefined && twilio.validateRequest(authToken, signature, url, params);
}

/**
 * The same check for a socket's opening request. Twilio's docs don't say which
 * form of the address is signed for sockets, and its support notes mention an
 * added slash, so we accept each form of our own address. Every one of them
 * still needs our auth token to sign.
 */
export function isTwilioSocket(authToken: string, signature: string | undefined, publicUrl: string, path: string): boolean {
  const secure = publicUrl.replace(/^https:/, "wss:");
  return [`${secure}${path}`, `${secure}${path}/`, `${publicUrl}${path}`, `${publicUrl}${path}/`].some((url) =>
    isTwilioWebhook(authToken, signature, url, {}),
  );
}
