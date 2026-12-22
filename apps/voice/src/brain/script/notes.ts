import type { BusinessProfile, CallRecord, Lead } from "@pickup/core";
import type { CallNotes } from "../brain.js";
import { readIntake, urgencyFrom, type Intake } from "./intake.js";
import { LINES, NOTES } from "./lines.js";

const HEADLINE_LENGTH = 70;

function clip(text: string): string {
  return text.length <= HEADLINE_LENGTH ? text : `${text.slice(0, HEADLINE_LENGTH - 1).trimEnd()}…`;
}

function leadFrom(call: CallRecord, answers: Intake["answers"]): Lead {
  return {
    callerName: answers.name ?? null,
    job: answers.job ?? null,
    area: answers.area ?? null,
    urgency: call.emergency ? "emergency" : urgencyFrom(answers.urgency),
    callbackTime: answers.callbackTime ?? null,
  };
}

/**
 * Notes without a model: fixed wording in the owner's language around the
 * caller's own words, which stay in the language they were said in.
 */
export function writeNotes(profile: BusinessProfile, call: CallRecord): CallNotes {
  const { answers, phone } = readIntake(call.transcript);
  const lead = leadFrom(call, answers);
  const lang = profile.ownerLanguage;
  const notes = NOTES[lang];
  const callerLang = call.callerLanguage ?? profile.languages[0] ?? lang;
  const who = lead.callerName ?? LINES[lang].someone;
  const jobForCaller = lead.job ?? LINES[callerLang].yourRequest;
  if (!lead.job) {
    // Someone who left only a name or number still wants calling back.
    const left = [lead.callerName && notes.name(lead.callerName), phone && notes.phone(phone)].filter(Boolean);
    const text = [notes.noDetails, ...left].join(" ");
    return { lead, summary: { lang, headline: notes.noDetails, text, jobForCaller }, translations: {} };
  }
  const text = [
    notes.calledAbout(who, lead.job),
    lead.area && notes.where(lead.area),
    phone && notes.phone(phone),
    notes.urgency[lead.urgency],
    lead.callbackTime && notes.callAt(lead.callbackTime),
    callerLang !== lang && notes.spoke[callerLang],
  ].filter(Boolean).join(" ");
  return { lead, summary: { lang, headline: clip(`${who}: ${lead.job}`), text, jobForCaller }, translations: {} };
}
