import type {
  BusinessProfile,
  CallbackOutcome,
  CallRecord,
  DecisionKind,
  LanguageCode,
  Lead,
  Summary,
  Turn,
} from "@pickup/core";

export type BrainKind = CallRecord["brain"];

/** What the owner decided, when this call is us phoning the customer back. */
export interface CallbackPlan {
  channel: CallRecord["channel"];
  decision: DecisionKind;
  /** The day and time the owner chose, as an ISO date. */
  when: string | null;
  /** The plan as it was said to the customer in the fixed opening. */
  spokenPlan: string;
  job: string;
}

export interface ReplyRequest {
  profile: BusinessProfile;
  history: readonly Turn[];
  lang: LanguageCode;
  channel: CallRecord["channel"];
  /** False when the caller hides their number or calls from a browser, so we have to ask for one. */
  knowsNumber: boolean;
  callback: CallbackPlan | null;
  signal: AbortSignal;
}

export type ReplyEvent = { type: "text"; token: string } | { type: "end_call" };

export interface Draft {
  profile: BusinessProfile;
  assumptions: string[];
}

export interface CallNotes {
  lead: Lead;
  summary: Summary;
  /** Real translations into the owner's language, by turn id. Empty when none were made. */
  translations: Record<string, string>;
}

export interface CallbackReading {
  outcome: Exclude<CallbackOutcome, "no_answer" | "maybe_recording">;
  /** True when the customer asked something instead of answering. */
  isQuestion: boolean;
}

/** The part that writes words. Rules in plain code decide which of them are spoken. */
export interface Brain {
  readonly kind: BrainKind;
  reply(request: ReplyRequest): AsyncIterable<ReplyEvent>;
  draftProfile(description: string): Promise<Draft>;
  summarise(profile: BusinessProfile, call: CallRecord): Promise<CallNotes>;
  readCallbackReply(plan: CallbackPlan, customerWords: string, lang: LanguageCode): Promise<CallbackReading>;
}
