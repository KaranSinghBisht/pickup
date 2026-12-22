import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";
import { DailyLimits } from "../src/limits/daily.js";
import { MemoryStore } from "../src/store/memory.js";
import { today } from "../src/store/store.js";

const CALLER = "+14155550123";
function limited(env: Record<string, string> = {}) {
  const store = new MemoryStore();
  return { store, limits: new DailyLimits(store, loadConfig(env).caps), used: async () => (await store.usage(today())).callSeconds };
}

describe("daily call minutes", () => {
  it("come back when a short call ends, and the number is never stored", async () => {
    const { store, limits } = limited({ CAP_CALL_MINUTES_PER_DAY: "6", CAP_CALL_SECONDS: "300" });
    const first = await limits.admitCall("incoming", CALLER);
    expect(first.seconds).toBe(300);
    expect((await limits.admitCall("incoming", "+14155550124")).seconds).toBe(60);
    await expect(limits.admitCall("incoming", "+14155550125")).rejects.toMatchObject({ code: "daily_limit" });
    await limits.settle(first, 30);
    expect((await limits.admitCall("incoming", "+14155550126")).seconds).toBe(270);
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
    const placed = await Promise.allSettled(Array.from({ length: 30 }, (_, index) => limits.admitCall(source, `+1415555${1000 + index}`)));
    const held = placed.reduce((total, result) => total + (result.status === "fulfilled" ? result.value.seconds : 0), 0);
    expect(held).toBe(40 * 60);
    expect((await limits.admitCall("incoming", CALLER)).seconds).toBe(360);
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
    await limits.admitCall("incoming", CALLER);
    await expect(limits.admitCall("incoming", CALLER)).rejects.toMatchObject({ code: "caller_limit" });
    expect((await limits.admitCall("incoming", "+14155550124")).seconds).toBe(360);
  });

  it("count everyone who hides their number together", async () => {
    const { limits } = limited({ CAP_CALL_MINUTES_PER_DAY: "600" });
    expect(await allowed(Array.from({ length: 12 }, () => limits.admitCall("incoming", null)))).toBe(5);
    // Browser calls have no number either, but those visitors have their own limits.
    expect(await allowed(Array.from({ length: 12 }, () => limits.admitCall("browser", null)))).toBe(12);
  });
});
