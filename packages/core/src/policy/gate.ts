import type { BusinessProfile } from "../business.js";
import type { RuleFiring, RuleName } from "../call.js";
import type { LanguageCode } from "../languages.js";
import { PHRASES } from "../phrases.js";
import { priceProblem } from "./money.js";
import { promiseProblem } from "./promises.js";

export interface GateContext {
  profile: BusinessProfile;
  lang: LanguageCode;
  /** True only on a callback after the owner accepted, when plans are the owner's own. */
  ownerHasDecided: boolean;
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
    const { profile, lang, ownerHasDecided } = this.context;
    const phrases = PHRASES[lang];
    const price = priceProblem(sentence, profile);
    if (price) return this.replace("price", sentence, phrases.priceDeferral(profile.ownerName), price);
    const promise = ownerHasDecided ? null : promiseProblem(sentence);
    if (promise) return this.replace("promise", sentence, phrases.promiseDeferral(profile.ownerName), promise);
    return { spoken: sentence, firing: null };
  }

  private replace(rule: RuleName, original: string, replacement: string, reason: string): GateResult {
    const spoken = this.replaced.has(rule) ? "" : replacement;
    this.replaced.add(rule);
    const at = (this.context.now?.() ?? new Date()).toISOString();
    return { spoken, firing: { rule, at, original, spoken, reason } };
  }
}
