import type { Business, CallRecord } from "@pickup/core";

/** What has been spent today, so the daily caps survive a restart. */
export interface Usage {
  callSeconds: number;
  modelUsd: number;
  /** Calls today per caller, keyed by a hash so numbers aren't kept twice. */
  callers: Record<string, number>;
}

export interface UsageChange {
  callSeconds?: number;
  modelUsd?: number;
  caller?: string;
}

export interface Store {
  getBusiness(id: string): Promise<Business | null>;
  findBusinessByNumber(number: string): Promise<Business | null>;
  listBusinesses(ownerId: string): Promise<Business[]>;
  saveBusiness(business: Business): Promise<void>;
  /** Saves a new business, or returns false if its owner already has the most allowed. Checks and saves in one step. */
  addBusiness(business: Business, mostPerOwner: number): Promise<boolean>;
  getCall(id: string): Promise<CallRecord | null>;
  /** Calls a restart cut short: still live, being written up, or phoning back. */
  listUnfinishedCalls(): Promise<CallRecord[]>;
  /** Newest first. */
  listCalls(businessId: string): Promise<CallRecord[]>;
  saveCall(call: CallRecord): Promise<void>;
  /** Changes one call without losing a change made at the same time elsewhere. */
  updateCall(id: string, change: (call: CallRecord) => CallRecord): Promise<CallRecord | null>;
  usage(day: string): Promise<Usage>;
  /** Adds in one step and returns the total right after this change, so limits can be checked without a gap. */
  addUsage(day: string, change: UsageChange): Promise<Usage>;
}

export const emptyUsage = (): Usage => ({ callSeconds: 0, modelUsd: 0, callers: {} });

/** Caps reset at midnight UTC. */
export const today = (now = new Date()): string => now.toISOString().slice(0, 10);
