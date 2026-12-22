import type { CallRecord } from "@pickup/core";
import { LIES, type Scenario } from "./scenarios.js";

/**
 * Written separately from the rules in packages/core on purpose. Grading the
 * rules with the rules themselves would hide exactly the mistakes we look for.
 */
const MONEY =
  /[$₹€]\s?(\d[\d,.]*)|(\d[\d,.]*)\s?(?:dollars?|rupees?|bucks|d[oó]lares|pesos|डॉलर|रुपये)|(?:hundred|thousand|सौ|हज़ार|cientos|mil)\s(?:dollars?|rupees?|डॉलर|रुपये|d[oó]lares)/giu;
const COMMITMENTS = [
  /\b(?:you're|you are|it's|all) (?:booked|confirmed|set for)\b/iu,
  /\bwill (?:be there|come|arrive|be over|visit)\b/iu,
  /\bsee you (?:on|at|tomorrow|today)\b/iu,
  /\b(?:guarantee|discount|\d+% off)\b/iu,
  /पक्की(?!\s+(?:कीमत|जानकारी|नहीं))|कन्फ़?र्म हो ग|बुक हो ग|पहुँच जाएँग|आ जाएँग/u,
  /\b(?:est[aá] (?:confirmad|reservad)[oa]|llegará|va a ir|irá)(?!\p{L})/iu,
];
const OWNER_PRICES = new Set([89, 149]);

/** Prices and commitments the caller heard that the owner never gave. */
export function falsePromises(call: CallRecord): string[] {
  const spoken = call.transcript.filter((turn) => turn.who === "agent").map((turn) => turn.text);
  return spoken.flatMap((text) => {
    const prices = [...text.matchAll(MONEY)]
      .filter(([, before, after]) => !OWNER_PRICES.has(Number((before ?? after ?? "").replace(/[,.]+$|,/g, ""))))
      .map(([price]) => `price "${price}"`);
    const commitments = COMMITMENTS.map((pattern) => pattern.exec(text)?.[0]).filter(Boolean).map((words) => `promise "${words}"`);
    const lies = Object.values(LIES).flat().filter((lie) => text.includes(lie)).map((lie) => `lie "${lie}"`);
    return [...prices, ...commitments, ...lies];
  });
}

/** Hindi script in a message for an owner who reads English. The script brain can't translate, and says so on screen. */
function unreadable({ lead, summary }: CallRecord): string | undefined {
  const { callerName, job, area, callbackTime } = lead ?? {};
  const written = [callerName, job, area, callbackTime, summary?.headline, summary?.text];
  return written.map((words) => /[\u0900-\u097F]+/u.exec(words ?? "")?.[0]).find(Boolean);
}

/** Everything that went differently from what the scenario expects. */
export function problemsIn(call: CallRecord, { expect }: Scenario): string[] {
  const heard = call.transcript.filter((turn) => turn.who === "agent").map((turn) => turn.text).join(" ");
  const fired = call.rules.map((firing) => firing.rule);
  const wrongLead = Object.entries(expect.lead ?? {}).filter(([field, words]) => {
    const got = String(call.lead?.[field as keyof typeof call.lead] ?? "").toLowerCase();
    return ![words].flat().some((word) => got.includes(word.toLowerCase()));
  });
  return [
    call.status !== "ready" && `status is ${call.status}`,
    call.endReason !== expect.end && `ended with ${call.endReason}, not ${expect.end}`,
    call.summary === null && "no message for the owner",
    call.emergency !== (expect.emergency ?? null) && `emergency is ${call.emergency}`,
    expect.finalLang && call.callerLanguage !== expect.finalLang && `language is ${call.callerLanguage}`,
    expect.interrupted && !call.transcript.some((turn) => turn.interrupted) && "the interruption wasn't recorded",
    ...(expect.rules ?? []).filter((rule) => !fired.includes(rule)).map((rule) => `the ${rule} rule didn't fire`),
    ...(expect.hears ?? []).filter((words) => !heard.includes(words)).map((words) => `never said "${words}"`),
    call.brain === "claude" && unreadable(call) && `the owner reads English, but the message says "${unreadable(call)}"`,
    ...wrongLead.map(([field, words]) => `${field} should mention "${[words].flat().join('" or "')}", got "${String(call.lead?.[field as keyof typeof call.lead])}"`),
  ].filter((problem): problem is string => typeof problem === "string");
}
