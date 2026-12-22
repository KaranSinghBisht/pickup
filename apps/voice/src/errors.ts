import { SpeechRefused } from "./speech/speech.js";

/** An error whose message is safe to show to people. */
export class AppError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const notFound = (what: string) => new AppError("not_found", 404, `We couldn't find that ${what}.`);

export const phoneNotConnected = () =>
  new AppError(
    "phone_not_connected",
    503,
    "Phone calls aren't connected yet. You can still try the agent with a practice call.",
  );

const PLAIN_ERRORS = new Set<unknown>([Error, AppError, SpeechRefused, TypeError, RangeError]);

/**
 * Short description of an unknown error for the logs. Parsing and API errors
 * can quote what a caller said, so for those only the kind and status are kept.
 */
export function describeError(error: unknown): string {
  if (!(error instanceof Error)) return "Unknown error";
  if (PLAIN_ERRORS.has(error.constructor)) return `${error.name}: ${error.message}`;
  const status = "status" in error && typeof error.status === "number" ? ` (status ${error.status})` : "";
  return `${error.constructor.name}${status}`;
}
