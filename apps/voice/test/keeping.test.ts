import { DEMO_BUSINESS_ID, type Business, type CallRecord } from "@pickup/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { newCall } from "../src/call/record.js";
import { cleanDaily, deleteUntouched } from "../src/store/cleaning.js";
import { MemoryStore } from "../src/store/memory.js";
import { seedDemo } from "../src/store/seed.js";
import { testApp } from "./app-helpers.js";
import { business, profile } from "./helpers.js";

const NOW = new Date("2026-12-22T12:00:00Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);
const made = (id: string, days: number, change: Partial<Business> = {}) => {
  const at = daysAgo(days).toISOString();
  return business({ id, ownerId: `owner of ${id}`, createdAt: at, updatedAt: at, ...change });
};
const called = (id: string, businessId: string, days: number, change: Partial<CallRecord> = {}): CallRecord => ({
  ...newCall({ id, business: business({ id: businessId }), channel: "practice", brain: "script", now: daysAgo(days) }),
  status: "ready",
  ...change,
});
const idsLeft = async (store: MemoryStore, ids: string[]) => {
  const found = await Promise.all(ids.map((id) => store.getBusiness(id)));
  return ids.filter((_, index) => found[index]);
};
const callsLeft = async (store: MemoryStore, ids: string[]) => {
  const found = await Promise.all(ids.map((id) => store.getCall(id)));
  return ids.filter((_, index) => found[index]);
};
afterEach(() => vi.useRealTimers());

describe("the most businesses we keep", () => {
  const most = { perOwner: 20, overall: 3 };

  it("can't be passed, even when they're all sent at once", async () => {
    const store = new MemoryStore();
    const results = await Promise.all(Array.from({ length: 9 }, (_, index) => store.addBusiness(made(`b${index}`, 0), most)));
    expect(results.filter((result) => result === "added")).toHaveLength(3);
    expect(results.filter((result) => result === "store_full")).toHaveLength(6);
  });

  it("lets a new owner in by dropping one that was never called or changed for a day", async () => {
    const store = new MemoryStore();
    await store.saveBusiness(made("recent", 0.5));
    await store.saveBusiness(made("forgotten", 3));
    await store.saveBusiness(made("older, but called", 9));
    await store.saveCall(called("c1", "older, but called", 9));
    expect(await store.addBusiness(made("new", 0), most)).toBe("added");
    expect(await idsLeft(store, ["recent", "forgotten", "older, but called", "new"])).toEqual(["recent", "older, but called", "new"]);
    expect(await store.addBusiness(made("newer", 0), most)).toBe("store_full");
  });

  it("never drops the demo or one with a phone number", async () => {
    const store = new MemoryStore();
    await seedDemo(store, null, daysAgo(90));
    await store.saveBusiness(made("numbered", 90, { phoneNumber: "+15125550111" }));
    expect(await store.addBusiness(made("new", 0), { perOwner: 20, overall: 2 })).toBe("store_full");
    expect(await idsLeft(store, [DEMO_BUSINESS_ID, "numbered"])).toEqual([DEMO_BUSINESS_ID, "numbered"]);
  });

  it("is explained to the visitor", async () => {
    const line = await testApp();
    const at = new Date().toISOString();
    for (let index = 0; index < 1_000; index += 1) await line.store.saveBusiness(business({ id: `b${index}`, ownerId: "x", createdAt: at, updatedAt: at }));
    const refused = await line.api("POST", "/api/businesses", { profile: profile() });
    expect(refused).toMatchObject({ status: 503, body: { error: { code: "store_full", message: expect.stringContaining("tomorrow") } } });
    await line.app.close();
  });
});

describe("the most calls we keep", () => {
  it("drops the oldest practice call first, and a customer's call only when there's no other", async () => {
    const store = new MemoryStore(3);
    await store.saveCall(called("customer", "a", 9, { channel: "phone" }));
    await store.saveCall(called("old", "a", 5));
    await store.saveCall(called("newer", "b", 4));
    await store.saveCall(called("n1", "a", 0, { channel: "phone" }));
    expect(await callsLeft(store, ["customer", "old", "newer", "n1"])).toEqual(["customer", "newer", "n1"]);
    await store.saveCall(called("n2", "a", 0, { channel: "phone" }));
    await store.saveCall(called("n3", "a", 0, { channel: "phone" }));
    expect(await callsLeft(store, ["customer", "newer", "n1", "n2", "n3"])).toEqual(["n1", "n2", "n3"]);
  });

  it("never drops a call in progress, or one whose customer is being phoned", async () => {
    const store = new MemoryStore(3);
    const decision = { kind: "accept", when: null, decidedAt: "", outcome: null, customerReply: null, callbackCallId: null } as const;
    await store.saveCall(called("live", "a", 9, { status: "live" }));
    await store.saveCall(called("writing", "a", 9, { status: "summarising" }));
    await store.saveCall(called("phoning", "a", 9, { decision: { ...decision, status: "calling" } }));
    await store.saveCall(called("new", "a", 0));
    expect(await callsLeft(store, ["live", "writing", "phoning", "new"])).toEqual(["live", "writing", "phoning", "new"]);
  });

  it("drops nothing when a call we already have changes", async () => {
    const store = new MemoryStore(2);
    await store.saveCall(called("one", "a", 2));
    await store.saveCall(called("two", "a", 1));
    await store.saveCall(called("two", "a", 1, { endReason: "completed" }));
    expect(await callsLeft(store, ["one", "two"])).toEqual(["one", "two"]);
  });
});

describe("practice businesses nobody touches", () => {
  async function filled() {
    const store = new MemoryStore();
    await seedDemo(store, null, daysAgo(90));
    await store.saveBusiness(made("stale", 31));
    await store.saveBusiness(made("fresh", 29));
    await store.saveBusiness(made("still called", 90));
    await store.saveBusiness(made("numbered", 90, { phoneNumber: "+15125550111" }));
    await store.saveCall(called("its call", "stale", 31));
    await store.saveCall(called("demo call", DEMO_BUSINESS_ID, 60));
    await store.saveCall(called("recent call", "still called", 2));
    return store;
  }
  const everyone = [DEMO_BUSINESS_ID, "stale", "fresh", "still called", "numbered"];
  const kept = [DEMO_BUSINESS_ID, "fresh", "still called", "numbered"];

  it("go after 30 days, with their calls", async () => {
    const store = await filled();
    expect(await deleteUntouched(store, NOW)).toBe(1);
    expect(await idsLeft(store, everyone)).toEqual(kept);
    expect(await callsLeft(store, ["its call", "demo call", "recent call"])).toEqual(["demo call", "recent call"]);
    expect(await deleteUntouched(store, NOW)).toBe(0);
  });

  it("are looked for every day", async () => {
    vi.useFakeTimers({ now: daysAgo(3) });
    const store = await filled();
    const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
    cleanDaily(store, log);
    await vi.advanceTimersByTimeAsync(24 * 60 * 60 * 1000);
    expect(await idsLeft(store, everyone)).toEqual(everyone);
    await vi.advanceTimersByTimeAsync(3 * 24 * 60 * 60 * 1000);
    expect(await idsLeft(store, everyone)).not.toContain("stale");
    expect(log.info).toHaveBeenCalledTimes(1);
    expect(log.error).not.toHaveBeenCalled();
  });
});
