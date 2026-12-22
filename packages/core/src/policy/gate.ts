import type { BusinessProfile } from "../business.ts";
import type { RuleFiring, RuleName } from "../call.ts";
import type { LanguageCode } from "../languages.ts";
import { PHRASES } from "../phrases.ts";
import { priceProblem } from "./money.ts";
import { repeatsPlan } from "./plan.ts";
import { promiseProblem } from "./promises.ts";

export interface GateContext {
  profile: BusinessProfile;
  lang: LanguageCode;
  /** The day and time the owner said they'd come, worded in `lang`. Null unless they accepted the job and gave one. */
  plannedVisit: string | null;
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
    const { profile, lang, plannedVisit } = this.context;
    const phrases = PHRASES[lang];
    const price = priceProblem(sentence, profile);
    if (price) return this.replace("price", sentence, phrases.priceDeferral(profile.ownerName), price);
    const promise = promiseProblem(sentence);
    const isOwnersPlan = plannedVisit !== null && repeatsPlan(sentence, plannedVisit, profile.ownerName, lang);
    if (promise && !isOwnersPlan) return this.replace("promise", sentence, phrases.promiseDeferral(profile.ownerName), promise);
    return { spoken: sentence, firing: null };
  }

  private replace(rule: RuleName, original: string, replacement: string, reason: string): GateResult {
    const spoken = this.replaced.has(rule) ? "" : replacement;
    this.replaced.add(rule);
    const at = (this.context.now?.() ?? new Date()).toISOString();
    return { spoken, firing: { rule, at, original, spoken, reason } };
  }
}
