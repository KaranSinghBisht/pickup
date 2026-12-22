import { DEMO_BUSINESS_ID, type Business, type CallRecord } from "@pickup/core";
import type { Snapshot } from "./memory.js";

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

/** Whose call it is: each visitor to the shared demo, or each business. */
const holderOf = ({ businessId, visitorId }: CallRecord) => (businessId === DEMO_BUSINESS_ID ? `visitor ${visitorId}` : businessId);

/** The oldest call of whoever has the most, so a flood pushes out its own calls and not other people's. */
function nextToDrop(calls: CallRecord[]): CallRecord | undefined {
  const held = new Map<string, CallRecord[]>();
  for (const call of calls) held.set(holderOf(call), [...(held.get(holderOf(call)) ?? []), call]);
  const [most = []] = [...held.values()].sort((a, b) => b.length - a.length);
  return most.sort((a, b) => a.startedAt.localeCompare(b.startedAt))[0];
}

/** Makes room for one more call. Customers' phone calls go only once there's nothing else to drop. */
export function makeRoomForCall(data: Snapshot, mostCalls: number): void {
  while (Object.keys(data.calls).length >= mostCalls) {
    const finished = Object.values(data.calls).filter((call) => !isUnfinished(call));
    const practice = finished.filter(({ channel }) => channel !== "phone");
    const dropped = nextToDrop(practice.length > 0 ? practice : finished);
    if (!dropped) return;
    delete data.calls[dropped.id];
  }
}
