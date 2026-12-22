import type { BusinessProfile, CallbackOutcome, LanguageCode } from "@pickup/core";
import type { CallbackPlan, CallbackReading } from "../brain/brain.js";
import { CALLBACK_LINES } from "./callback-lines.js";
import { isVoicemail } from "./voicemail.js";

export interface CallbackResult {
  outcome: CallbackOutcome;
  customerReply: string | null;
}

export type CallbackStep = { say: string; ends: boolean } | "reply" | "hang_up";

const MAX_UNCLEAR = 3;

/** Decides what to do with each thing the customer says when we phone them back. */
export class CallbackFlow {
  private result: CallbackResult | null = null;
  private askedForBetterTime = false;
  private unclear = 0;

  constructor(
    readonly plan: CallbackPlan,
    private readonly profile: BusinessProfile,
    private readonly read: (words: string, lang: LanguageCode) => Promise<CallbackReading>,
  ) {}

  /** The next fixed line, "reply" to let the brain answer a question first, or "hang_up" on a recording. */
  async next(words: string, lang: LanguageCode): Promise<CallbackStep> {
    const lines = CALLBACK_LINES[lang];
    const owner = this.profile.ownerName;
    if (isVoicemail(words)) {
      this.result = { outcome: "no_answer", customerReply: null };
      return "hang_up";
    }
    if (this.askedForBetterTime) {
      this.result = { outcome: "cannot_make_it", customerReply: words };
      return { say: lines.passOn(owner), ends: true };
    }
    const { outcome } = await this.read(words, lang);
    if (outcome === "unclear") return this.handleUnclear(words, lang);
    this.result = { outcome, customerReply: words };
    if (outcome === "agreed") return { say: lines.agreed(owner), ends: true };
    if (outcome === "acknowledged") return { say: lines.passOn(owner), ends: true };
    this.askedForBetterTime = true;
    return { say: lines.whenInstead, ends: false };
  }

  private handleUnclear(words: string, lang: LanguageCode): CallbackStep {
    this.unclear += 1;
    if (this.unclear < MAX_UNCLEAR) return "reply";
    this.result = { outcome: "unclear", customerReply: words };
    return { say: CALLBACK_LINES[lang].passOn(this.profile.ownerName), ends: true };
  }

  /** What to tell the owner, however the call ended. */
  finalResult(lastWords: string | null): CallbackResult {
    if (this.result) return this.result;
    return lastWords === null
      ? { outcome: "no_answer", customerReply: null }
      : { outcome: "unclear", customerReply: lastWords };
  }
}
