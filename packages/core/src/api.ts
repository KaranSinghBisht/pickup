import { z } from "zod";
import { BusinessProfile } from "./business.ts";
import { DecisionKind, RuleFiring } from "./call.ts";
import { LanguageCode } from "./languages.ts";

/**
 * Contract between the web app and the voice server.
 *
 * Every /api route needs `Authorization: Bearer <INTERNAL_API_TOKEN>` and `x-owner-id`.
 * Errors are `{ error: { code, message } }`, and `message` is safe to show to people.
 *
 * GET  /health                      -> Health
 * POST /api/draft                   DraftRequest      -> DraftResponse
 * GET  /api/businesses                                -> Business[]
 * POST /api/businesses              SaveBusiness      -> Business
 * GET  /api/businesses/:id                            -> Business
 * PUT  /api/businesses/:id          SaveBusiness      -> Business
 * GET  /api/businesses/:id/calls                      -> CallRecord[] (newest first)
 * GET  /api/calls/:id                                 -> CallRecord
 * POST /api/calls/:id/decision      DecisionRequest   -> CallRecord
 * POST /api/practice                PracticeRequest   -> PracticeSession
 * POST /api/voice-token             VoiceTokenRequest -> VoiceToken
 * POST /api/call-me                 CallMeRequest     -> CallMeResponse
 * WS   /practice?token=...          Conversation Relay messages plus PracticeEvent
 */
export const DEMO_BUSINESS_ID = "demo";

export const Health = z.object({
  ok: z.literal(true),
  brain: z.enum(["claude", "script"]),
  /** True when Twilio is set up and real calls work. */
  phone: z.boolean(),
  demoNumber: z.string().nullable(),
  /** True when visitors may ask the demo line to ring them. */
  callMe: z.boolean(),
});
export type Health = z.infer<typeof Health>;

export const DraftRequest = z.object({ description: z.string().trim().min(8).max(1200) });
export type DraftRequest = z.infer<typeof DraftRequest>;

export const DraftResponse = z.object({
  profile: BusinessProfile,
  /** Things we filled in that the owner did not say, for them to check. */
  assumptions: z.array(z.string()),
  brain: z.enum(["claude", "script"]),
});
export type DraftResponse = z.infer<typeof DraftResponse>;

export const SaveBusiness = z.object({ profile: BusinessProfile });
export type SaveBusiness = z.infer<typeof SaveBusiness>;

export const DecisionRequest = z.object({
  kind: DecisionKind,
  when: z.iso.datetime({ offset: true }).nullable(),
});
export type DecisionRequest = z.infer<typeof DecisionRequest>;

export const PracticeRequest = z.object({
  businessId: z.string().min(1).max(64),
  /** Set to rehearse the callback for a call the owner has decided on. */
  callbackFor: z.string().min(1).max(64).nullable().default(null),
});
export type PracticeRequest = z.input<typeof PracticeRequest>;

export const PracticeSession = z.object({ url: z.string(), callId: z.string() });
export type PracticeSession = z.infer<typeof PracticeSession>;

export const VoiceTokenRequest = z.object({ businessId: z.string().min(1).max(64) });
export const VoiceToken = z.object({ token: z.string(), expiresAt: z.string() });
export type VoiceToken = z.infer<typeof VoiceToken>;

export const CallMeRequest = z.object({
  number: z.string().trim().regex(/^\+[1-9]\d{7,14}$/, "Use the full number with its country code, like +14155550123"),
  businessId: z.string().min(1).max(64).default(DEMO_BUSINESS_ID),
});
export const CallMeResponse = z.object({ status: z.literal("calling") });

export const ApiError = z.object({ error: z.object({ code: z.string(), message: z.string() }) });
export type ApiError = z.infer<typeof ApiError>;

/** What the practice page receives over the socket. */
export const PracticeEvent = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), token: z.string(), last: z.boolean().default(false), lang: z.string().optional() }),
  z.object({ type: z.literal("end") }),
  z.object({ type: z.literal("rule"), firing: RuleFiring }),
  z.object({ type: z.literal("language"), language: LanguageCode }),
  z.object({ type: z.literal("problem"), message: z.string() }),
]);
export type PracticeEvent = z.infer<typeof PracticeEvent>;
