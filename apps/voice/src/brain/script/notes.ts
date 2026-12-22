import type { BusinessProfile, CallRecord, Lead } from "@pickup/core";
import type { CallNotes } from "../brain.js";
import { readIntake, urgencyFrom } from "./intake.js";
import { LINES, NOTES } from "./lines.js";

const HEADLINE_LENGTH = 70;

function clip(text: string): string {
  return text.length <= HEADLINE_LENGTH ? text : `${text.slice(0, HEADLINE_LENGTH - 1).trimEnd()}…`;
}

function leadFrom(call: CallRecord): Lead {
  const { answers } = readIntake(call.transcript);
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
  const lead = leadFrom(call);
  const lang = profile.ownerLanguage;
  const notes = NOTES[lang];
  const callerLang = call.callerLanguage ?? profile.languages[0] ?? lang;
  const who = lead.callerName ?? LINES[lang].someone;
  const jobForCaller = lead.job ?? LINES[callerLang].yourRequest;
  if (!lead.job) {
    return { lead, summary: { lang, headline: notes.noDetails, text: notes.noDetails, jobForCaller }, translations: {} };
  }
  const text = [
    notes.calledAbout(who, lead.job),
    lead.area && notes.where(lead.area),
    notes.urgency[lead.urgency],
    lead.callbackTime && notes.callAt(lead.callbackTime),
    callerLang !== lang && notes.spoke[callerLang],
  ].filter(Boolean).join(" ");
  return { lead, summary: { lang, headline: clip(`${who}: ${lead.job}`), text, jobForCaller }, translations: {} };
}
