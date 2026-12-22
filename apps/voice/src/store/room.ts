import { DEMO_BUSINESS_ID, type Business, type CallRecord } from "@pickup/core";
import type { Snapshot } from "./memory.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Set up on the website and never given a number, so no customer depends on it. */
const isPractice = ({ id, phoneNumber }: Business) => phoneNumber === null && id !== DEMO_BUSINESS_ID;

/** Still live, being written up, or phoning the customer back. */
export const isUnfinished = ({ status, decision }: CallRecord) =>
  status === "live" || status === "summarising" || decision?.status === "calling";

/** Deletes practice businesses not changed or called since then, and their calls. Returns how many. */
export function dropUntouched(data: Snapshot, since: Date): number {
  const oldest = since.toISOString();
  const calls = Object.values(data.calls);
  const isCalled = new Set(calls.filter(({ startedAt }) => startedAt >= oldest).map(({ businessId }) => businessId));
  const untouched = Object.values(data.businesses).filter(
    (business) => isPractice(business) && business.updatedAt < oldest && !isCalled.has(business.id),
  );
  const gone = new Set(untouched.map(({ id }) => id));
  for (const id of gone) delete data.businesses[id];
  for (const { id, businessId } of calls) if (gone.has(businessId)) delete data.calls[id];
  return gone.size;
}

/**
 * When we're full, a practice business left for a day without one call gives way.
 * Otherwise a flood of made-up ones would shut out new owners for a month.
 */
export function dropUnused(data: Snapshot, now: Date): boolean {
  const yesterday = new Date(now.getTime() - DAY_MS).toISOString();
  const called = new Set(Object.values(data.calls).map(({ businessId }) => businessId));
  const [unused] = Object.values(data.businesses)
    .filter((business) => isPractice(business) && business.updatedAt < yesterday && !called.has(business.id))
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
  if (unused) delete data.businesses[unused.id];
  return unused !== undefined;
}

/** Makes room for one more call. The oldest go first, and customers' phone calls only once there's nothing else to drop. */
export function makeRoomForCall(data: Snapshot, mostCalls: number): void {
  const calls = Object.values(data.calls);
  const tooMany = calls.length + 1 - mostCalls;
  if (tooMany <= 0) return;
  const isFromPhone = ({ channel }: CallRecord) => Number(channel === "phone");
  const finished = calls
    .filter((call) => !isUnfinished(call))
    .sort((a, b) => isFromPhone(a) - isFromPhone(b) || a.startedAt.localeCompare(b.startedAt));
  for (const { id } of finished.slice(0, tooMany)) delete data.calls[id];
}
