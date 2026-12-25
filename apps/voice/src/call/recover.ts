import type { CallRecord } from "@pickup/core";
import type { Brain } from "../brain/brain.js";
import { describeError } from "../errors.js";
import { today, type Store } from "../store/store.js";
import type { Log } from "./session.js";
import { writeUpInbound } from "./write-up.js";

export interface RecoveryTools {
  store: Store;
  /** The free one, because a server that keeps crashing would keep paying for the other. */
  backup: Brain;
  log: Log;
}

function closeOff(call: CallRecord): CallRecord {
  const wasCut = call.status === "live" || call.status === "summarising";
  const isCalling = call.decision?.status === "calling";
  return {
    ...call,
    status: wasCut ? "failed" : call.status,
    // The last thing said is the closest we know to when the line dropped.
    endedAt: call.endedAt ?? (wasCut ? (call.transcript.at(-1)?.at ?? null) : null),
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

/** A customer who was cut off still told us something, so the owner gets a message about it. */
async function writeUpCut({ store, backup, log }: RecoveryTools, call: CallRecord): Promise<void> {
  const callerSpoke = call.transcript.some((turn) => turn.who === "caller");
  if (call.status !== "failed" || call.kind !== "inbound" || !callerSpoke) return;
  try {
    const business = await store.getBusiness(call.businessId);
    if (business) await writeUpInbound({ store, brain: backup, backup, log }, business.profile, call);
  } catch (error) {
    log.error({ callId: call.id, problem: describeError(error) }, "Writing up a call the server dropped failed");
  }
}

/**
 * A restart drops every live call, so say so in the records instead of leaving them "live" for ever.
 * Their minutes were only held in memory, so they're added back to the day the call started.
 */
export async function recoverCalls(tools: RecoveryTools, maxSeconds: number, now: Date = new Date()): Promise<number> {
  const { store } = tools;
  const unfinished = await store.listUnfinishedCalls();
  for (const call of unfinished) {
    const callSeconds = uncountedSeconds(call, maxSeconds, now);
    if (callSeconds > 0) await store.addUsage(today(new Date(call.startedAt)), { callSeconds });
    const closed = await store.updateCall(call.id, closeOff);
    const wasCut = call.status === "live" || call.status === "summarising";
    if (closed && wasCut) await writeUpCut(tools, closed);
  }
  return unfinished.length;
}
