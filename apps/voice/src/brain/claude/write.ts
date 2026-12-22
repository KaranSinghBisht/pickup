import type Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { WRITING_MODEL } from "./cost.js";
import type { RecordUsage } from "./live.js";

const FALLBACK_BETA = "server-side-fallback-2026-07-01";

export interface WritingTask<T> {
  schema: z.ZodType<T>;
  system: string;
  input: string;
  timeoutMs: number;
  retries: number;
}

/** One structured answer from the writing model, or an error the caller can recover from. */
export async function writeStructured<T>(client: Anthropic, task: WritingTask<T>, record: RecordUsage): Promise<T> {
  const response = await client.beta.messages.parse(
    {
      model: WRITING_MODEL,
      max_tokens: 16_000,
      betas: [FALLBACK_BETA],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(task.schema) },
      system: task.system,
      messages: [{ role: "user", content: task.input }],
    },
    { timeout: task.timeoutMs, maxRetries: task.retries },
  );
  await record(WRITING_MODEL, response.usage);
  if (response.stop_reason !== "end_turn" || response.parsed_output === null) {
    throw new Error(`No usable answer from Claude: ${response.stop_reason}`);
  }
  return response.parsed_output;
}
