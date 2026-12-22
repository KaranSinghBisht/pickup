import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import type { Reserve } from "../../limits/daily.js";
import { costOf, wasTurnedAway, worstCost } from "./cost.js";

export interface WritingTask<T> {
  model: string;
  schema: z.ZodType<T>;
  system: string;
  input: string;
  maxTokens: number;
  timeoutMs: number;
  /** Extra tries after the API fails. Each one sets aside its own money. */
  retries: number;
  thinking?: { type: "disabled" };
}

const RETRY_AFTER_MS = 500;

function readAnswer<T>(response: Anthropic.Message, schema: z.ZodType<T>): T {
  if (response.stop_reason !== "end_turn") throw new Error(`No usable answer from Claude: ${response.stop_reason}`);
  const text = response.content.map((block) => (block.type === "text" ? block.text : "")).join("");
  return schema.parse(JSON.parse(text));
}

/** Asks once. The cost is recorded before the answer is read, because an unreadable one costs the same. */
async function askOnce<T>(client: Anthropic, task: WritingTask<T>, reserve: Reserve): Promise<T> {
  const { model, schema, system, input, maxTokens, timeoutMs, thinking } = task;
  const request = {
    model,
    max_tokens: maxTokens,
    ...(thinking && { thinking }),
    output_config: { effort: "low" as const, format: zodOutputFormat(schema) },
    system,
    messages: [{ role: "user" as const, content: input }],
  };
  const spending = await reserve(worstCost(request));
  let cost: number | null = null;
  try {
    // No SDK retries: it would hide the tries that failed, and they may cost money too.
    const response = await client.messages.create(request, { timeout: timeoutMs, maxRetries: 0 });
    cost = costOf(model, response.usage);
    return readAnswer(response, schema);
  } catch (error) {
    if (wasTurnedAway(error)) cost = 0;
    throw error;
  } finally {
    await spending.settle(cost);
  }
}

/**
 * One structured answer, or an error the caller can recover from. It names no
 * fallback models: Anthropic picks those, so their price couldn't be capped.
 */
export async function writeStructured<T>(client: Anthropic, task: WritingTask<T>, reserve: Reserve): Promise<T> {
  for (let retriesLeft = task.retries; ; retriesLeft -= 1) {
    try {
      return await askOnce(client, task, reserve);
    } catch (error) {
      if (retriesLeft <= 0 || !(error instanceof Anthropic.APIError)) throw error;
      await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS));
    }
  }
}
