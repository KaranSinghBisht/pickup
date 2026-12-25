import type { CallbackOutcome, CallRecord, LanguageCode, Lead, RuleName } from "@pickup/core";
import type { SlipField } from "./slip";

const FIELD_LABELS: Record<LanguageCode, { from: string; job: string; area: string; best: string; title: string }> = {
  en: { from: "From", job: "About", area: "Where", best: "Best time", title: "While you were out" },
  hi: { from: "किसने", job: "काम", area: "कहाँ", best: "सही समय", title: "आपके लिए संदेश" },
  es: { from: "De", job: "Asunto", area: "Dónde", best: "Mejor hora", title: "Mientras no estaba" },
};

export function slipTitle(lang: LanguageCode): string {
  return FIELD_LABELS[lang].title;
}

export function leadFields(lead: Lead, callerNumber: string | null, lang: LanguageCode): SlipField[] {
  const labels = FIELD_LABELS[lang];
  const from = [lead.callerName, callerNumber].filter(Boolean).join(", ");
  return [
    { label: labels.from, value: from || null },
    { label: labels.job, value: lead.job },
    { label: labels.area, value: lead.area },
    { label: labels.best, value: lead.callbackTime },
  ];
}

/** Stamped on the slip once the customer has said yes. */
export const AGREED_STAMP: Record<LanguageCode, string> = { en: "Agreed", hi: "तय हुआ", es: "Confirmado" };

export const RULE_LABELS: Record<RuleName, string> = {
  price: "Stopped a price you never gave",
  promise: "Stopped a promise only you can make",
  emergency: "Gave the safety message",
  abuse: "Handled abuse",
  time_limit: "Ended at the time limit",
};

export const OUTCOMES: Record<CallbackOutcome, string> = {
  agreed: "The customer agreed",
  cannot_make_it: "The customer can't make it",
  acknowledged: "The customer has been told",
  no_answer: "The customer didn't pick up",
  maybe_recording: "A person or a recording answered, we couldn't tell",
  unclear: "The customer's answer wasn't clear",
};

export const PLANS = { accept: "You took the job", call_back: "You'll call them back", decline: "You turned it down" };

export function decisionLine(call: CallRecord): string | null {
  if (!call.decision) return null;
  const { kind, status, outcome } = call.decision;
  if (outcome) return `${PLANS[kind]}. ${OUTCOMES[outcome]}.`;
  if (status === "calling") return `${PLANS[kind]}. Calling the customer now.`;
  if (status === "failed") return `${PLANS[kind]}. The callback didn't go through.`;
  return `${PLANS[kind]}. The customer hasn't been told yet.`;
}
