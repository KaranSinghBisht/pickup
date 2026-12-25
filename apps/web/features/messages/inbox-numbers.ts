import type { CallRecord, LanguageCode } from "@pickup/core";

export interface InboxNumbers {
  answered: number;
  waiting: number;
  agreed: number;
  languages: LanguageCode[];
  /** How many of the calls never went over a phone line. */
  practice: number;
}

/** A message the owner hasn't answered yet. */
export function isWaiting(call: CallRecord): boolean {
  return call.summary !== null && call.decision === null;
}

/** The message to show beside the list: the one asked for, or else the first still waiting, or else the newest. */
export function openCall(calls: CallRecord[], asked?: string | string[]): CallRecord | undefined {
  return calls.find(({ id }) => id === asked) ?? calls.find(isWaiting) ?? calls[0];
}

export function isUrgent(call: CallRecord): boolean {
  return call.emergency !== null || call.lead?.urgency === "emergency";
}

/** Counted from the calls themselves, so the numbers can't say more than the list does. */
export function inboxNumbers(calls: CallRecord[]): InboxNumbers {
  const spoken = calls.flatMap((call) => call.callerLanguage ?? []);
  return {
    answered: calls.length,
    waiting: calls.filter(isWaiting).length,
    agreed: calls.filter((call) => call.decision?.kind === "accept" && call.decision.outcome === "agreed").length,
    languages: [...new Set(spoken)],
    practice: calls.filter((call) => call.channel !== "phone").length,
  };
}

/** Says which of the numbers above are rehearsals. Null when every call came by phone. */
export function practiceNote({ answered, practice }: InboxNumbers): string | null {
  if (practice === 0) return null;
  if (practice === answered) return answered === 1 ? "This is a practice call." : "These are all practice calls.";
  return practice === 1 ? "One of these is a practice call." : `${practice} of these are practice calls.`;
}
