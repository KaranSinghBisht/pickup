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

/** The oldest call of whoever has the most of what's running out, so a flood pushes out its own calls and not other people's. */
function nextToDrop(calls: CallRecord[], weigh: (call: CallRecord) => number): CallRecord | undefined {
  const held = new Map<string, { calls: CallRecord[]; weight: number }>();
  for (const call of calls) {
    const holder = held.get(holderOf(call)) ?? { calls: [], weight: 0 };
    holder.calls.push(call);
    holder.weight += weigh(call);
    held.set(holderOf(call), holder);
  }
  const [most] = [...held.values()].sort((a, b) => b.weight - a.weight);
  return most?.calls.sort((a, b) => a.startedAt.localeCompare(b.startedAt))[0];
}

/**
 * What may go to make room, least missed first: visitors' tries of the shared demo,
 * then owners' practice calls, then customers' phone calls.
 */
function droppable(calls: CallRecord[]): CallRecord[] {
  const practice = calls.filter(({ channel }) => channel !== "phone");
  const demo = practice.filter(({ businessId }) => businessId === DEMO_BUSINESS_ID);
  return [demo, practice].find((group) => group.length > 0) ?? calls;
}

export interface MostCalls {
  number: number;
  bytes: number;
}

const sizeOf = (call: CallRecord) => Buffer.byteLength(JSON.stringify(call));

/** Makes room for one more call. */
export function makeRoomForCall(data: Snapshot, most: MostCalls): void {
  const sizes = new Map(Object.values(data.calls).map((call) => [call.id, sizeOf(call)]));
  let bytes = [...sizes.values()].reduce((total, size) => total + size, 0);
  while (Object.keys(data.calls).length >= most.number || bytes >= most.bytes) {
    const finished = Object.values(data.calls).filter((call) => !isUnfinished(call));
    const isTooBig = bytes >= most.bytes;
    const dropped = nextToDrop(droppable(finished), ({ id }) => (isTooBig ? (sizes.get(id) ?? 0) : 1));
    if (!dropped) return;
    bytes -= sizes.get(dropped.id) ?? 0;
    delete data.calls[dropped.id];
  }
}
