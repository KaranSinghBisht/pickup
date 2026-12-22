import type Anthropic from "@anthropic-ai/sdk";

export const LIVE_MODEL = "claude-haiku-5-5";
export const WRITING_MODEL = "claude-sonnet-5-6";

/** US dollars per million tokens (Anthropic price list, December 2026). */
const PRICES: Record<string, { input: number; output: number }> = {
  [LIVE_MODEL]: { input: 0.1, output: 0.5 },
  [WRITING_MODEL]: { input: 2, output: 10 },
};
const CACHE_WRITE = 1.25;
const CACHE_READ = 0.1;

type Tokens = Pick<
  Anthropic.Usage,
  "input_tokens" | "output_tokens" | "cache_creation_input_tokens" | "cache_read_input_tokens"
>;

/** Cost in dollars. Unknown models are charged at the dearer rate so the cap errs on the safe side. */
export function costOf(model: string, usage: Tokens): number {
  const price = PRICES[model] ?? { input: 5, output: 25 };
  const input =
    usage.input_tokens +
    (usage.cache_creation_input_tokens ?? 0) * CACHE_WRITE +
    (usage.cache_read_input_tokens ?? 0) * CACHE_READ;
  return (input * price.input + usage.output_tokens * price.output) / 1_000_000;
}
