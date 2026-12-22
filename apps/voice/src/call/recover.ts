import type { CallRecord } from "@pickup/core";
import { today, type Store } from "../store/store.js";

function closeOff(call: CallRecord): CallRecord {
  const wasCut = call.status === "live" || call.status === "summarising";
  const isCalling = call.decision?.status === "calling";
  return {
    ...call,
    status: wasCut ? "failed" : call.status,
    endReason: call.endReason ?? (wasCut ? "server_restarted" : null),
    decision: call.decision && isCalling ? { ...call.decision, status: "failed" } : call.decision,
  };
}

/** The most a call cut off by a crash can have used. Practice calls use no phone minutes, and ended ones are already counted. */
function uncountedSeconds(call: CallRecord, maxSeconds: number, now: Date): number {
  if (call.status !== "live" || call.channel === "practice") return 0;
  const sinceStart = (now.getTime() - Date.parse(call.startedAt)) / 1000;
  return Math.min(Math.max(sinceStart, 0), maxSeconds);
}

/**
 * A restart drops every live call, so say so in the records instead of leaving them "live" for ever.
 * Their minutes were only held in memory, so they're added back to the day the call started.
 */
export async function closeUnfinishedCalls(store: Store, maxSeconds: number, now: Date = new Date()): Promise<number> {
  const unfinished = await store.listUnfinishedCalls();
  for (const call of unfinished) {
    const callSeconds = uncountedSeconds(call, maxSeconds, now);
    if (callSeconds > 0) await store.addUsage(today(new Date(call.startedAt)), { callSeconds });
    await store.updateCall(call.id, closeOff);
  }
  return unfinished.length;
}
