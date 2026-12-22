import { randomUUID } from "node:crypto";
import type { Business, CallRecord } from "@pickup/core";
import type { BrainKind } from "../brain/brain.js";

export interface NewCall {
  id?: string;
  business: Business;
  channel: CallRecord["channel"];
  brain: BrainKind;
  callerNumber?: string | null;
  twilioCallSid?: string | null;
  visitorId?: string | null;
  /** The call this one phones back about. */
  parent?: CallRecord | null;
  now: Date;
}

export const newCallId = () => randomUUID();

export function newCall(input: NewCall): CallRecord {
  const { parent = null } = input;
  return {
    id: input.id ?? newCallId(),
    businessId: input.business.id,
    kind: parent ? "callback" : "inbound",
    channel: input.channel,
    parentCallId: parent?.id ?? null,
    visitorId: input.visitorId ?? null,
    twilioCallSid: input.twilioCallSid ?? null,
    callerNumber: input.callerNumber ?? null,
    callerLanguage: parent?.callerLanguage ?? null,
    startedAt: input.now.toISOString(),
    endedAt: null,
    status: "live",
    endReason: null,
    brain: input.brain,
    transcript: [],
    rules: [],
    emergency: null,
    lead: null,
    summary: null,
    decision: null,
    replyMs: [],
  };
}
