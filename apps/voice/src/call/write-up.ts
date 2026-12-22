import type { BusinessProfile, CallbackOutcome, CallRecord } from "@pickup/core";
import type { Brain, CallNotes } from "../brain/brain.js";
import { describeError } from "../errors.js";
import type { Store } from "../store/store.js";
import type { CallbackResult } from "./callback-flow.js";
import { withDangers } from "./danger.js";
import type { Log } from "./session.js";

export interface WriteUpTools {
  store: Store;
  brain: Brain;
  backup: Brain;
  log: Log;
}

async function takeNotes(tools: WriteUpTools, profile: BusinessProfile, call: CallRecord): Promise<CallNotes> {
  const { brain, backup, log } = tools;
  const callerSpoke = call.transcript.some((turn) => turn.who === "caller");
  if (!callerSpoke) return backup.summarise(profile, call);
  try {
    return await brain.summarise(profile, call);
  } catch (error) {
    log.warn({ callId: call.id, problem: describeError(error) }, "The model couldn't write this call up, so the script did");
    return backup.summarise(profile, call);
  }
}

function withTranslations(call: CallRecord, translations: CallNotes["translations"]): CallRecord["transcript"] {
  return call.transcript.map((turn) => ({ ...turn, translated: translations[turn.id] ?? null }));
}

/** Writes the owner's notes for a call a customer made. */
export async function writeUpInbound(tools: WriteUpTools, profile: BusinessProfile, call: CallRecord): Promise<void> {
  const { lead, summary, translations } = withDangers(await takeNotes(tools, profile, call), profile, call);
  await tools.store.updateCall(call.id, (current) => ({
    ...current,
    lead,
    summary,
    transcript: withTranslations(current, translations),
    status: "ready",
  }));
}

/** We don't know what the customer thinks of the plan, so the owner may have them called again. */
const NO_ANSWER_YET: readonly CallbackOutcome[] = ["no_answer", "maybe_recording", "unclear"];

/** Records how the customer took the plan on both calls: this one and the one it answers. */
export async function writeUpCallback(
  tools: WriteUpTools,
  profile: BusinessProfile,
  call: CallRecord,
  result: CallbackResult,
): Promise<void> {
  const { store } = tools;
  if (call.parentCallId) {
    await store.updateCall(call.parentCallId, (parent) => ({
      ...parent,
      decision: parent.decision && {
        ...parent.decision,
        ...result,
        status: NO_ANSWER_YET.includes(result.outcome) ? "failed" : "done",
        callbackCallId: call.id,
      },
    }));
  }
  const needsTranslation = call.transcript.some((turn) => turn.lang !== profile.ownerLanguage);
  const translations = needsTranslation ? (await takeNotes(tools, profile, call)).translations : {};
  await store.updateCall(call.id, (current) => ({
    ...current,
    transcript: withTranslations(current, translations),
    status: "ready",
  }));
}
