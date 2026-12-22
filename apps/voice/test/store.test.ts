import { mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { closeUnfinishedCalls } from "../src/call/recover.js";
import { newCall } from "../src/call/record.js";
import { loadConfig } from "../src/config.js";
import { DailyLimits } from "../src/limits/daily.js";
import { OneTimeTokens } from "../src/limits/one-time.js";
import { FileStore } from "../src/store/file.js";
import { MemoryStore } from "../src/store/memory.js";
import { seedDemo } from "../src/store/seed.js";
import { business } from "./helpers.js";

let directory = "";
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "pickup-test-"));
});
afterEach(() => rm(directory, { recursive: true, force: true }));

const call = (id: string) => newCall({ id, business: business(), channel: "practice", brain: "script", now: new Date() });

describe("the file store", () => {
  it("keeps everything across a restart, in a file only we can read", async () => {
    const store = await FileStore.open(directory);
    await seedDemo(store, null);
    await Promise.all(Array.from({ length: 50 }, (_, index) => store.saveCall(call(`c${index}`))));
    await store.addUsage("2026-12-22", { modelUsd: 0.5, caller: "hash" });

    const reopened = await FileStore.open(directory);
    expect((await reopened.listCalls("asha")).length).toBe(50);
    expect(await reopened.getBusiness("demo")).not.toBeNull();
    expect(await reopened.usage("2026-12-22")).toEqual({ callSeconds: 0, modelUsd: 0.5, callers: { hash: 1 } });
    expect(await readdir(directory)).toEqual(["pickup.json"]);
    expect((await stat(join(directory, "pickup.json"))).mode & 0o077).toBe(0);
  });

  it("refuses to start over a damaged file, and leaves it alone", async () => {
    const path = join(directory, "pickup.json");
    await writeFile(path, "{ half a file");
    await expect(FileStore.open(directory)).rejects.toThrow("Move it aside");
    expect(await readFile(path, "utf8")).toBe("{ half a file");
  });

  it("closes off calls a restart cut short", async () => {
    const store = new MemoryStore();
    await store.saveCall(call("cut"));
    await store.saveCall({ ...call("fine"), status: "ready" });
    expect(await closeUnfinishedCalls(store)).toBe(1);
    expect(await store.getCall("cut")).toMatchObject({ status: "failed", endReason: "server_restarted" });
    expect(await store.getCall("fine")).toMatchObject({ status: "ready" });
  });
});

describe("daily limits", () => {
  it("gives the time back when a short call ends, and never stores the number", async () => {
    const store = new MemoryStore();
    const limits = new DailyLimits(store, loadConfig({ CAP_CALL_MINUTES_PER_DAY: "6", CAP_CALL_SECONDS: "300" }).caps);
    const first = await limits.admitCall("+14155550123");
    expect(first.seconds).toBe(300);
    expect((await limits.admitCall(null)).seconds).toBe(60);
    await expect(limits.admitCall(null)).rejects.toMatchObject({ code: "daily_limit" });
    await limits.settle(first, 30);
    expect((await limits.admitCall(null)).seconds).toBe(270);
    expect(JSON.stringify(await store.usage(new Date().toISOString().slice(0, 10)))).not.toContain("4155550123");
  });
});

describe("one-time tokens", () => {
  it("work once and expire", () => {
    let now = 0;
    const tokens = new OneTimeTokens<string>(1_000, () => now);
    const [used, late] = [tokens.issue("a"), tokens.issue("b")];
    expect(tokens.take(used)).toBe("a");
    expect(tokens.take(used)).toBeNull();
    now = 1_000;
    expect(tokens.take(late)).toBeNull();
  });
});
