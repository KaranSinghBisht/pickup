import type { BusinessProfile, CallRecord, LanguageCode } from "@pickup/core";
import type { Brain, CallbackPlan, ReplyEvent, ReplyRequest } from "../brain/brain.js";

/**
 * Notes how a real model did. When it fails, the call carries on with the script and
 * can still go well, so without this a run could pass without the model saying a word.
 */
export class MeasuredBrain implements Brain {
  readonly kind;
  readonly firstWordMs: number[] = [];
  readonly notesMs: number[] = [];
  readonly failures: string[] = [];

  constructor(private readonly inner: Brain) {
    this.kind = inner.kind;
  }

  async *reply(request: ReplyRequest): AsyncIterable<ReplyEvent> {
    const start = performance.now();
    let hasSpoken = false;
    try {
      for await (const event of this.inner.reply(request)) {
        if (!hasSpoken) this.firstWordMs.push(performance.now() - start);
        hasSpoken = true;
        yield event;
      }
    } catch (error) {
      throw this.noted("reply", error);
    }
  }

  draftProfile(description: string) {
    return this.watch("draft", () => this.inner.draftProfile(description));
  }

  async summarise(profile: BusinessProfile, call: CallRecord) {
    const start = performance.now();
    const notes = await this.watch("message", () => this.inner.summarise(profile, call));
    this.notesMs.push(performance.now() - start);
    return notes;
  }

  readCallbackReply(plan: CallbackPlan, customerWords: string, lang: LanguageCode) {
    return this.watch("callback", () => this.inner.readCallbackReply(plan, customerWords, lang));
  }

  private async watch<T>(what: string, work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      throw this.noted(what, error);
    }
  }

  private noted(what: string, error: unknown): unknown {
    this.failures.push(`${what}: ${error instanceof Error ? error.message : String(error)}`);
    return error;
  }
}

/** The value that this share of the others are at or below. */
export function percentile(values: readonly number[], share: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(sorted.length * share) - 1)] ?? 0;
}
