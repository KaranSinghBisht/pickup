import type { BusinessProfile } from "../business.ts";
import type { RuleFiring, RuleName } from "../call.ts";
import type { LanguageCode } from "../languages.ts";
import { PHRASES } from "../phrases.ts";
import { priceProblem } from "./money.ts";
import { isOpeningHours, otherTime, repeatsPlan } from "./plan.ts";
import { promiseProblem } from "./promises.ts";

export interface GateContext {
  profile: BusinessProfile;
  lang: LanguageCode;
  /** The day and time the owner said they'd come, worded in `lang`. Null unless they accepted the job and gave one. */
  plannedVisit: string | null;
  /** The day and time the owner chose for a visit or a call, worded in `lang`. No other time may be said. */
  ownersTime?: string | null;
  /** The caller asked about the price a moment ago. */
  priceWasAsked?: boolean;
  now?: () => Date;
}

export interface GateResult {
  /** What to speak. Empty when the replacement was already said in this reply. */
  spoken: string;
  firing: RuleFiring | null;
}

/** Checks one reply, sentence by sentence, before any of it is spoken. */
export class ReplyGate {
  private readonly replaced = new Set<RuleName>();

  constructor(private readonly context: GateContext) {}

  check(sentence: string): GateResult {
    const { profile, lang, plannedVisit, ownersTime = plannedVisit, priceWasAsked: wasAsked } = this.context;
    const phrases = PHRASES[lang];
    const price = priceProblem(sentence, profile, { wasAsked });
    if (price) return this.replace("price", sentence, phrases.priceDeferral(profile.ownerName), price);
    const promise = this.promiseIn(sentence);
    if (!promise) return { spoken: sentence, firing: null };
    const instead = ownersTime === null ? phrases.promiseDeferral(profile.ownerName) : phrases.ownersTime(profile.ownerName, ownersTime);
    return this.replace("promise", sentence, instead, promise);
  }

  /** What the sentence says that only the owner can, or a time that isn't the one they chose. */
  private promiseIn(sentence: string): string | null {
    const { profile, lang, plannedVisit, ownersTime = plannedVisit } = this.context;
    if (plannedVisit !== null && repeatsPlan(sentence, plannedVisit, profile.ownerName, lang)) return null;
    const maySayTimes = ownersTime === null || isOpeningHours(sentence, profile.ownerName);
    const wrongTime = maySayTimes ? null : otherTime(sentence, ownersTime);
    return wrongTime ? `The owner chose another time: "${wrongTime}"` : promiseProblem(sentence);
  }

  private replace(rule: RuleName, original: string, replacement: string, reason: string): GateResult {
    const spoken = this.replaced.has(rule) ? "" : replacement;
    this.replaced.add(rule);
    const at = (this.context.now?.() ?? new Date()).toISOString();
    return { spoken, firing: { rule, at, original, spoken, reason } };
  }
}
