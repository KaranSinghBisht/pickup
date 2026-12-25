import type { Business, CallRecord } from "@pickup/core";
import { dropUntouched, isUnfinished, makeRoomForCall, type MostCalls } from "./room.js";
import { emptyUsage, type Added, type Store, type Usage, type UsageChange } from "./store.js";

export interface Snapshot {
  businesses: Record<string, Business>;
  calls: Record<string, CallRecord>;
  usage: Record<string, Usage>;
}

const DAYS_OF_USAGE = 7;
/**
 * Every change rewrites the whole file, so it has to stay small. A normal call takes about 2 KB, but
 * a caller who never stops talking can fill 100 KB, so the size counts as well as the number.
 */
const MOST_CALLS: MostCalls = { number: 2_000, bytes: 5_000_000 };

/** Keeps everything in memory. The file store adds saving to disk. */
export class MemoryStore implements Store {
  protected data: Snapshot = { businesses: {}, calls: {}, usage: {} };

  private readonly most: MostCalls;

  constructor(most: Partial<MostCalls> = {}) {
    this.most = { ...MOST_CALLS, ...most };
  }

  /** Called after every change; resolves when the change is safe. */
  protected async persist(): Promise<void> {}

  async getBusiness(id: string) {
    return copy(own(this.data.businesses, id));
  }

  async findBusinessByNumber(number: string) {
    return copy(Object.values(this.data.businesses).find((business) => business.phoneNumber === number));
  }

  async listBusinesses(ownerId: string) {
    const owned = Object.values(this.data.businesses).filter((business) => business.ownerId === ownerId);
    return structuredClone(owned.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }

  async saveBusiness(business: Business) {
    this.data.businesses[business.id] = structuredClone(business);
    await this.persist();
  }

  async addBusiness(business: Business, most: { perOwner: number; overall: number }): Promise<Added> {
    const all = Object.values(this.data.businesses);
    if (all.filter(({ ownerId }) => ownerId === business.ownerId).length >= most.perOwner) return "owner_full";
    if (all.length >= most.overall) return "store_full";
    await this.saveBusiness(business);
    return "added";
  }

  async deleteUntouched(since: Date) {
    const deleted = dropUntouched(this.data, since);
    if (deleted > 0) await this.persist();
    return deleted;
  }

  async getCall(id: string) {
    return copy(own(this.data.calls, id));
  }

  async listUnfinishedCalls() {
    return structuredClone(Object.values(this.data.calls).filter(isUnfinished));
  }

  async listCalls(businessId: string) {
    const calls = Object.values(this.data.calls).filter((call) => call.businessId === businessId);
    calls.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    return structuredClone(calls.map((call) => ({ ...call, transcript: [], rules: [] })));
  }

  async saveCall(call: CallRecord) {
    if (!own(this.data.calls, call.id)) makeRoomForCall(this.data, this.most);
    this.data.calls[call.id] = structuredClone(call);
    await this.persist();
  }

  async updateCall(id: string, change: (call: CallRecord) => CallRecord) {
    const current = own(this.data.calls, id);
    if (!current) return null;
    const next = change(structuredClone(current));
    this.data.calls[id] = structuredClone(next);
    await this.persist();
    return next;
  }

  async usage(day: string) {
    return structuredClone(this.data.usage[day] ?? emptyUsage());
  }

  async addUsage(day: string, change: UsageChange) {
    const usage = this.data.usage[day] ?? emptyUsage();
    usage.callSeconds += change.callSeconds ?? 0;
    usage.modelUsd += change.modelUsd ?? 0;
    if (change.caller) usage.callers[change.caller] = (usage.callers[change.caller] ?? 0) + 1;
    this.data.usage[day] = usage;
    this.dropOldUsage();
    // Copied before the wait, so callers adding at the same time each see their own total.
    const total = structuredClone(usage);
    await this.persist();
    return total;
  }

  private dropOldUsage() {
    const days = Object.keys(this.data.usage).sort();
    for (const day of days.slice(0, -DAYS_OF_USAGE)) delete this.data.usage[day];
  }
}

/** Ids come from visitors, and "constructor" is on every object without anybody saving it. */
const own = <T>(records: Record<string, T>, id: string): T | undefined => (Object.hasOwn(records, id) ? records[id] : undefined);

function copy<T>(value: T | undefined): T | null {
  return value === undefined ? null : structuredClone(value);
}
