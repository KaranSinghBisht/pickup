import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";
import { DailyLimits, type CallSource } from "../src/limits/daily.js";
import { MemoryStore } from "../src/store/memory.js";
import { today } from "../src/store/store.js";
import { PracticePlaces } from "../src/practice/places.js";

const CALLER = "+14155550123";
const other = (index: number) => `+1415555${1000 + index}`;
/** A call that was let in and whose line then opened. */
async function connected(limits: DailyLimits, source: CallSource, number: string | null) {
  const call = await limits.admitCall(source, number);
  await limits.connect(call);
  return call;
}
function limited(env: Record<string, string> = {}) {
  const store = new MemoryStore();
  return { store, limits: new DailyLimits(store, loadConfig(env).caps), used: async () => (await store.usage(today())).callSeconds };
}

describe("daily call minutes", () => {
  it("come back when a short call ends, and the number is never stored", async () => {
    const { store, limits } = limited({ CAP_CALL_MINUTES_PER_DAY: "6", CAP_CALL_SECONDS: "300" });
    const first = await connected(limits, "incoming", CALLER);
    expect(first.seconds).toBe(300);
    expect((await connected(limits, "incoming", other(1))).seconds).toBe(60);
    await expect(limits.admitCall("incoming", other(2))).rejects.toMatchObject({ code: "daily_limit" });
    await limits.settle(first, 30);
    expect((await connected(limits, "incoming", other(3))).seconds).toBe(270);
    expect(JSON.stringify(await store.usage(today()))).not.toContain("4155550123");
  });

  it("are counted once, by whoever reports the end first", async () => {
    const { limits, used } = limited();
    const call = await limits.admitCall("outgoing", CALLER);
    await Promise.all([limits.settle(call, 42), limits.settle(call, 40)]);
    expect(await used()).toBe(42);
  });

  it.each(["outgoing", "browser"] as const)("leave a third for people calling in, however many %s calls there are", async (source) => {
    const { limits } = limited();
    const placed = await Promise.allSettled(Array.from({ length: 30 }, (_, index) => connected(limits, source, other(index))));
    const held = placed.reduce((total, result) => total + (result.status === "fulfilled" ? result.value.seconds : 0), 0);
    expect(held).toBe(40 * 60);
    expect((await connected(limits, "incoming", CALLER)).seconds).toBe(360);
  });
});

describe("a caller who hangs up before the line opens", () => {
  it("holds half a minute, not a whole call", async () => {
    const { limits } = limited();
    // Sixty minutes used to be blocked by ten of these.
    for (let index = 0; index < 60; index += 1) await limits.admitCall("incoming", other(index));
    expect((await connected(limits, "incoming", CALLER)).seconds).toBe(360);
  });

  it("holds nothing at all after half a minute", async () => {
    let now = Date.now();
    const limits = new DailyLimits(new MemoryStore(), loadConfig({ CAP_CALL_MINUTES_PER_DAY: "1" }).caps, () => new Date(now));
    await limits.admitCall("incoming", other(1));
    await limits.admitCall("incoming", other(2));
    await expect(limits.admitCall("incoming", CALLER)).rejects.toMatchObject({ code: "daily_limit" });
    now += 30_000;
    expect((await connected(limits, "incoming", CALLER)).seconds).toBe(60);
  });

  it("doesn't let calls that open together share the same minutes", async () => {
    const { limits } = limited({ CAP_CALL_MINUTES_PER_DAY: "12" });
    const calls = await Promise.all(Array.from({ length: 10 }, (_, index) => connected(limits, "incoming", other(index))));
    expect(calls.reduce((total, { seconds }) => total + seconds, 0)).toBeLessThanOrEqual(12 * 60);
    // Each was let in, so each gets at least the half minute it held.
    expect(Math.min(...calls.map(({ seconds }) => seconds))).toBeGreaterThanOrEqual(30);
  });

  it("changes nothing for calls we place, which report their own end", async () => {
    const { limits } = limited();
    const call = await limits.admitCall("outgoing", CALLER);
    expect(call.seconds).toBe(360);
    await limits.connect(call);
    expect(call.seconds).toBe(360);
  });
});

describe("calls per number", () => {
  const allowed = async (tries: Promise<unknown>[]) => (await Promise.allSettled(tries)).filter(({ status }) => status === "fulfilled").length;

  it("can't be passed by calling many times at once", async () => {
    const { limits } = limited({ CAP_CALL_MINUTES_PER_DAY: "600" });
    expect(await allowed(Array.from({ length: 12 }, () => limits.admitCall("incoming", CALLER)))).toBe(5);
  });

  it("don't hold any minutes when they're refused", async () => {
    const { limits } = limited({ CAP_CALLS_PER_CALLER_PER_DAY: "1", CAP_CALL_MINUTES_PER_DAY: "12" });
    await connected(limits, "incoming", CALLER);
    await expect(limits.admitCall("incoming", CALLER)).rejects.toMatchObject({ code: "caller_limit" });
    expect((await connected(limits, "incoming", other(1))).seconds).toBe(360);
  });

  it("don't count our own call backs against the customer ringing in", async () => {
    const { limits } = limited({ CAP_CALL_MINUTES_PER_DAY: "600" });
    expect(await allowed(Array.from({ length: 9 }, () => limits.admitCall("outgoing", CALLER)))).toBe(5);
    expect(await allowed(Array.from({ length: 9 }, () => limits.admitCall("incoming", CALLER)))).toBe(5);
  });

  it("count people who hide their number together, with room for ten of them", async () => {
    const { limits } = limited({ CAP_CALL_MINUTES_PER_DAY: "600" });
    expect(await allowed(Array.from({ length: 60 }, () => limits.admitCall("incoming", null)))).toBe(50);
    // Browser calls have no number either, but those visitors have their own limits.
    expect(await allowed(Array.from({ length: 12 }, () => limits.admitCall("browser", null)))).toBe(12);
  });
});

describe("callers who hide their number", () => {
  it("leave minutes for everyone else, because one person could be all of them", async () => {
    const { limits } = limited({ CAP_CALL_MINUTES_PER_DAY: "30", CAP_CALL_SECONDS: "300" });
    for (let index = 0; index < 4; index += 1) await limits.settle(await connected(limits, "incoming", null), 300);
    await expect(limits.admitCall("incoming", null)).rejects.toMatchObject({ code: "daily_limit" });
    expect((await connected(limits, "incoming", CALLER)).seconds).toBe(300);
  });
});

describe("practice places", () => {
  it("counts one home's IPv6 addresses together", () => {
    const places = new PracticePlaces();
    const visitor = (last: number, network = "2001:db8:1:1") => ({ ownerId: `owner-${network}-${last}`, ip: `${network}::${last}` });
    const taken = Array.from({ length: 10 }, (_, last) => places.take(visitor(last + 1)));
    expect(taken.filter(Boolean)).toHaveLength(4);
    expect(places.take(visitor(1, "2001:db8:1:2"))).not.toBeNull();
    taken[0]?.();
    expect(places.hasRoom(visitor(11))).toBe(true);
  });
});
