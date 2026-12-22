import { z } from "zod";
import { LanguageCode } from "./languages.ts";

export const EmergencyKind = z.enum(["gas", "fire", "injury", "electric", "flood"]);
export type EmergencyKind = z.infer<typeof EmergencyKind>;

export const RuleName = z.enum(["price", "promise", "emergency", "abuse", "time_limit"]);
export type RuleName = z.infer<typeof RuleName>;

/** One time plain code overruled or replaced what the model wanted to say. */
export const RuleFiring = z.object({
  rule: RuleName,
  at: z.string(),
  /** What the model wrote, or what the caller said for emergencies and abuse. */
  original: z.string(),
  /** What was actually spoken. */
  spoken: z.string(),
  reason: z.string(),
});
export type RuleFiring = z.infer<typeof RuleFiring>;

/** Who wrote the words: a fixed line, the model, a rule, or the backup script. */
export const TurnSource = z.enum(["caller", "fixed", "model", "rule", "script"]);

export const Turn = z.object({
  id: z.string(),
  who: z.enum(["caller", "agent"]),
  text: z.string(),
  lang: LanguageCode,
  at: z.string(),
  source: TurnSource,
  interrupted: z.boolean().default(false),
  /** The same words in the owner's language, when that differs. */
  translated: z.string().nullable().default(null),
});
export type Turn = z.infer<typeof Turn>;

export const Urgency = z.enum(["emergency", "soon", "flexible", "unknown"]);
export type Urgency = z.infer<typeof Urgency>;

export const Lead = z.object({
  callerName: z.string().nullable(),
  job: z.string().nullable(),
  area: z.string().nullable(),
  urgency: Urgency,
  callbackTime: z.string().nullable(),
});
export type Lead = z.infer<typeof Lead>;

export const Summary = z.object({
  /** Language the headline and text are written in: the owner's. */
  lang: LanguageCode,
  headline: z.string(),
  text: z.string(),
  /** The job in the caller's language, for the callback. */
  jobForCaller: z.string(),
});
export type Summary = z.infer<typeof Summary>;

export const DecisionKind = z.enum(["accept", "call_back", "decline"]);
export type DecisionKind = z.infer<typeof DecisionKind>;

export const CallbackOutcome = z.enum([
  "agreed",
  "cannot_make_it",
  "acknowledged",
  "no_answer",
  /** We heard something that may have been a voicemail greeting, so it isn't the customer's answer. */
  "maybe_recording",
  "unclear",
]);
export type CallbackOutcome = z.infer<typeof CallbackOutcome>;

/** What the owner chose, and how telling the customer went. */
export const Decision = z.object({
  kind: DecisionKind,
  decidedAt: z.string(),
  /** When the owner will come (accept) or phone (call_back). */
  when: z.string().nullable(),
  status: z.enum(["waiting", "calling", "done", "failed"]),
  outcome: CallbackOutcome.nullable(),
  /** The customer's own words about the plan. */
  customerReply: z.string().nullable(),
  callbackCallId: z.string().nullable(),
});
export type Decision = z.infer<typeof Decision>;

export const CallRecord = z.object({
  id: z.string(),
  businessId: z.string(),
  kind: z.enum(["inbound", "callback"]),
  /** How the caller reached us. "practice" is a simulated call with no phone line. */
  channel: z.enum(["phone", "browser", "practice"]),
  parentCallId: z.string().nullable(),
  /** Browser visitor who made a practice call, so only they can read it back. */
  visitorId: z.string().nullable(),
  twilioCallSid: z.string().nullable(),
  callerNumber: z.string().nullable(),
  callerLanguage: LanguageCode.nullable(),
  startedAt: z.string(),
  endedAt: z.string().nullable(),
  status: z.enum(["live", "summarising", "ready", "failed"]),
  endReason: z.string().nullable(),
  /** Which brain spoke: Claude, or the offline script. */
  brain: z.enum(["claude", "script"]),
  transcript: z.array(Turn),
  rules: z.array(RuleFiring),
  emergency: EmergencyKind.nullable(),
  lead: Lead.nullable(),
  summary: Summary.nullable(),
  decision: Decision.nullable(),
  /** Time from the end of the caller's turn to our first words, per reply. */
  replyMs: z.array(z.number()),
});
export type CallRecord = z.infer<typeof CallRecord>;
