import { LANGUAGES, type CallRecord } from "@pickup/core";
import { dateTime, duration } from "../../lib/format";
import { OUTCOMES, PLANS, RULE_LABELS } from "./labels";

export type EventState = "done" | "good" | "bad" | "danger" | "now" | "next";

export interface JobEvent {
  title: string;
  state: EventState;
  at: string | null;
  detail?: string | null;
}

export const callerName = (call: CallRecord): string => call.lead?.callerName ?? "The customer";

function theCall(call: CallRecord): JobEvent[] {
  const spoke = call.callerLanguage && `Spoke ${LANGUAGES[call.callerLanguage].label}`;
  const length = duration(call.startedAt, call.endedAt);
  const events: JobEvent[] = [{
    title: `${callerName(call)} called`, state: "done", at: call.startedAt, detail: [spoke, length].filter(Boolean).join(", "),
  }];
  const danger = call.rules.find((firing) => firing.rule === "emergency");
  if (danger) events.push({ title: RULE_LABELS.emergency, state: "danger", at: danger.at });
  return events;
}

function theMessage(call: CallRecord): JobEvent {
  if (call.status === "live") return { title: "On the phone now", state: "now", at: null };
  if (call.status === "summarising") return { title: "Writing your message", state: "now", at: null };
  if (!call.summary) return { title: "No message was left", state: "bad", at: call.endedAt };
  return { title: "Pickup wrote your message", state: "done", at: call.endedAt, detail: `In ${LANGUAGES[call.summary.lang].label}` };
}

function telling(call: CallRecord, callback: CallRecord | null): JobEvent[] {
  const { decision } = call;
  if (!decision) return [];
  if (decision.status === "waiting") return [{ title: `${callerName(call)} hasn't been told yet`, state: "next", at: null }];
  const title = callback?.channel === "practice" ? "You practised the callback" : "Pickup called them back";
  const called: JobEvent[] = callback ? [{ title, state: "done", at: callback.startedAt }] : [];
  if (decision.status === "calling") return [{ title: `Telling ${callerName(call)} now`, state: "now", at: callback?.startedAt ?? null }];
  if (!decision.outcome) return [...called, { title: "The callback didn't go through", state: "bad", at: callback?.endedAt ?? null }];
  const state = decision.outcome === "agreed" ? "good" : decision.outcome === "acknowledged" ? "done" : "bad";
  return [...called, { title: OUTCOMES[decision.outcome], state, at: callback?.endedAt ?? null }];
}

/** Everything that has happened to a job so far, oldest first, ending with what's next. */
export function jobEvents(call: CallRecord, callback: CallRecord | null, timezone: string): JobEvent[] {
  const { decision } = call;
  const events = [...theCall(call), theMessage(call)];
  if (!decision) return call.summary ? [...events, { title: "Waiting for your answer", state: "next", at: null }] : events;
  const plan = decision.when && `${decision.kind === "accept" ? "Visit" : "Your call"} ${dateTime(decision.when, timezone)}`;
  return [...events, { title: PLANS[decision.kind], state: "done", at: decision.decidedAt, detail: plan }, ...telling(call, callback)];
}
