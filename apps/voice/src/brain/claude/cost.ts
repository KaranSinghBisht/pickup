import Anthropic from "@anthropic-ai/sdk";

export const LIVE_MODEL = "claude-haiku-5-5";
export const WRITING_MODEL = "claude-sonnet-5-6";

interface Price {
  input: number;
  output: number;
}

/** US dollars per million tokens (Anthropic price list, December 2026). */
const PRICES: Record<string, Price> = {
  [LIVE_MODEL]: { input: 0.1, output: 0.5 },
  [WRITING_MODEL]: { input: 2, output: 10 },
};
/** Haiku charges more for the whole request once its prompt passes this length. */
const LONG_PROMPT_TOKENS = 100_000;
const LONG_PROMPT_PRICES: Record<string, Price> = { [LIVE_MODEL]: { input: 0.5, output: 2.5 } };
/** The dearest model there is, so an unknown one errs on the safe side. */
const UNKNOWN_MODEL: Price = { input: 10, output: 50 };
const CACHE_WRITE = 1.25;
const CACHE_READ = 0.1;
/** Room for the instructions the API adds itself for tools and fixed answer formats. */
const ADDED_BY_API_TOKENS = 1_000;

type Tokens = Pick<
  Anthropic.Usage,
  "input_tokens" | "output_tokens" | "cache_creation_input_tokens" | "cache_read_input_tokens"
>;

function priceOf(model: string, promptTokens: number): Price {
  const long = promptTokens > LONG_PROMPT_TOKENS ? LONG_PROMPT_PRICES[model] : undefined;
  return long ?? PRICES[model] ?? UNKNOWN_MODEL;
}

/** What a request cost, in dollars. */
export function costOf(model: string, usage: Tokens): number {
  const written = usage.cache_creation_input_tokens ?? 0;
  const read = usage.cache_read_input_tokens ?? 0;
  const price = priceOf(model, usage.input_tokens + written + read);
  const input = usage.input_tokens + written * CACHE_WRITE + read * CACHE_READ;
  return (input * price.input + usage.output_tokens * price.output) / 1_000_000;
}

/** Counts names and values without JSON's escapes, which would make some words look six times longer. */
function bytesIn(value: unknown): number {
  if (typeof value !== "object" || value === null) return Buffer.byteLength(String(value));
  return Object.entries(value).reduce((total, [name, part]) => total + Buffer.byteLength(name) + bytesIn(part), 0);
}

/**
 * True when the API answered with an error status, so it made no message.
 * Anthropic's docs say errored batch requests aren't billed, and don't mention
 * other requests. A timeout or a dropped connection tells us nothing.
 */
export const wasTurnedAway = (error: unknown): boolean =>
  error instanceof Anthropic.APIError && typeof error.status === "number" && error.status >= 400;

/**
 * The most a request can cost, worked out before it's sent. A token covers at
 * least one byte, so counting bytes can overstate the prompt but never understate it.
 */
export function worstCost(request: { model: string; max_tokens: number }): number {
  return costOf(request.model, {
    input_tokens: 0,
    // Turned to JSON and back, which leaves only what is really sent.
    cache_creation_input_tokens: bytesIn(JSON.parse(JSON.stringify(request))) + ADDED_BY_API_TOKENS,
    cache_read_input_tokens: 0,
    output_tokens: request.max_tokens,
  });
}
