import { detectEmergencies, emergencyNumber, PHRASES, type BusinessProfile, type CallRecord, type EmergencyKind } from "@pickup/core";
import type { CallNotes } from "../brain/brain.js";

/** Every danger the caller got a safety line for, in the order they described them. */
function dangersIn(call: CallRecord): EmergencyKind[] {
  const answered: EmergencyKind[] = [];
  for (const { rule, original } of call.rules) {
    // Each safety line answers the worst danger that hadn't had one yet, as the call does.
    const danger = rule === "emergency" && detectEmergencies(original).find((each) => !answered.includes(each));
    if (danger) answered.push(danger);
  }
  return answered;
}

/** Puts the danger first in the owner's message, in fixed words, whatever the notes left out. */
export function withDangers(notes: CallNotes, profile: BusinessProfile, call: CallRecord): CallNotes {
  const { lead, summary } = notes;
  const { dangerReport } = PHRASES[summary.lang];
  const reports = dangersIn(call).map((danger) => dangerReport[danger](emergencyNumber(profile.country)));
  if (reports.length === 0) return notes;
  return {
    ...notes,
    lead: { ...lead, urgency: "emergency" },
    summary: {
      ...summary,
      headline: [...reports.map(({ headline }) => headline), summary.headline].join(" "),
      text: [...reports.map(({ text }) => text), summary.text].join(" "),
    },
  };
}
