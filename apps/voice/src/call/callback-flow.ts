import type { BusinessProfile, CallbackOutcome, LanguageCode } from "@pickup/core";
import type { CallbackPlan, CallbackReading } from "../brain/brain.js";
import { CALLBACK_LINES } from "./callback-lines.js";
import { isVoicemail, saysYes, soundsRecorded } from "./voicemail.js";

export interface CallbackResult {
  outcome: CallbackOutcome;
  customerReply: string | null;
}

export type CallbackStep = { say: string; ends: boolean } | "reply";

const MAX_UNCLEAR = 3;

/** Decides what to do with each thing the customer says when we phone them back. */
export class CallbackFlow {
  private result: CallbackResult | null = null;
  private askedForBetterTime = false;
  private unclear = 0;
  private hasHeardWords = false;
  private mayBeRecording = false;

  constructor(
    readonly plan: CallbackPlan,
    private readonly profile: BusinessProfile,
    private readonly read: (words: string, lang: LanguageCode) => Promise<CallbackReading>,
  ) {}

  /** The next fixed line, or "reply" to let the brain answer a question first. */
  async next(words: string, lang: LanguageCode): Promise<CallbackStep> {
    const lines = CALLBACK_LINES[lang];
    const owner = this.profile.ownerName;
    const isFirst = !this.hasHeardWords;
    this.hasHeardWords = true;
    if (isFirst && isVoicemail(words)) {
      this.result = { outcome: "no_answer", customerReply: null };
      return { say: lines.recording, ends: true };
    }
    if (this.result?.outcome === "no_answer") {
      // Someone may have spoken up after all, or the recording has more to say. "No, I'm here!" isn't a no
      // to the plan, so ask again, and only a clear answer counts.
      this.result = null;
      this.mayBeRecording = true;
      return { say: this.plan.spokenPlan, ends: false };
    }
    // Someone can say yes and mention a message in one breath. Anything short of a yes stays in doubt.
    const isDoubtful = soundsRecorded(words);
    if (isDoubtful && (this.askedForBetterTime || !saysYes(words))) return this.handleDoubt(words, lang);
    if (this.askedForBetterTime) {
      this.result = { outcome: "cannot_make_it", customerReply: words };
      return { say: lines.passOn(owner), ends: true };
    }
    const { outcome } = await this.read(words, lang);
    if (isDoubtful && outcome !== "agreed") return this.handleDoubt(words, lang);
    if (outcome === "unclear") return this.handleUnclear(words, lang);
    this.result = { outcome, customerReply: words };
    if (outcome === "agreed") return { say: lines.agreed(owner), ends: true };
    if (outcome === "acknowledged") return { say: lines.passOn(owner), ends: true };
    this.askedForBetterTime = true;
    return { say: lines.whenInstead, ends: false };
  }

  /** Carries on, in case it's a person, but takes back a "no" that a greeting may have been mistaken for. */
  private handleDoubt(words: string, lang: LanguageCode): CallbackStep {
    this.mayBeRecording = true;
    if (!this.askedForBetterTime) return this.handleUnclear(words, lang);
    this.result = this.noClearAnswer(words);
    return { say: CALLBACK_LINES[lang].passOn(this.profile.ownerName), ends: true };
  }

  private noClearAnswer(words: string): CallbackResult {
    return this.mayBeRecording ? { outcome: "maybe_recording", customerReply: null } : { outcome: "unclear", customerReply: words };
  }

  private handleUnclear(words: string, lang: LanguageCode): CallbackStep {
    this.unclear += 1;
    if (this.unclear < MAX_UNCLEAR) return "reply";
    this.result = this.noClearAnswer(words);
    return { say: CALLBACK_LINES[lang].passOn(this.profile.ownerName), ends: true };
  }

  /** What to tell the owner, however the call ended. */
  finalResult(lastWords: string | null): CallbackResult {
    if (this.result) return this.result;
    return lastWords === null ? { outcome: "no_answer", customerReply: null } : this.noClearAnswer(lastWords);
  }
}
