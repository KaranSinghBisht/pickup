import type { CallRecord } from "@pickup/core";
import type { Store } from "../store/store.js";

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

/** A restart drops every live call, so say so in the records instead of leaving them "live" for ever. */
export async function closeUnfinishedCalls(store: Store): Promise<number> {
  const unfinished = await store.listUnfinishedCalls();
  for (const call of unfinished) await store.updateCall(call.id, closeOff);
  return unfinished.length;
}
