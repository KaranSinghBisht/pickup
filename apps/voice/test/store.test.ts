import { mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ScriptBrain } from "../src/brain/script/script-brain.js";
import { recoverCalls } from "../src/call/recover.js";
import { newCall } from "../src/call/record.js";
import { OneTimeTokens } from "../src/limits/one-time.js";
import { FileStore } from "../src/store/file.js";
import { MemoryStore } from "../src/store/memory.js";
import { today } from "../src/store/store.js";
import { seedDemo } from "../src/store/seed.js";
import { business, silentLog } from "./helpers.js";

let directory = "";
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "pickup-test-"));
});
afterEach(() => rm(directory, { recursive: true, force: true }));

const recover = (store: MemoryStore, now?: Date) => recoverCalls({ store, backup: new ScriptBrain(), log: silentLog }, 360, now);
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
    expect(await recover(store)).toBe(1);
    expect(await store.getCall("cut")).toMatchObject({ status: "failed", endReason: "server_restarted" });
    expect(await store.getCall("fine")).toMatchObject({ status: "ready" });
  });

  it("still counts the minutes of calls a restart cut short", async () => {
    const store = new MemoryStore();
    const now = new Date();
    const startedAgo = (seconds: number) => new Date(now.getTime() - seconds * 1000).toISOString();
    const cut = (id: string, seconds: number) => ({ ...call(id), channel: "phone" as const, startedAt: startedAgo(seconds) });
    await store.saveCall(cut("short", 100));
    // The server was down for hours, but no call runs past its limit.
    await store.saveCall({ ...cut("long", 0), startedAt: startedAgo(5_000), channel: "browser" });
    await store.saveCall({ ...cut("practice", 100), channel: "practice" });
    await store.saveCall({ ...cut("counted already", 100), status: "summarising" });
    await recover(store, now);
    const days = [...new Set([today(now), today(new Date(startedAgo(100))), today(new Date(startedAgo(5_000)))])];
    const usage = await Promise.all(days.map((day) => store.usage(day)));
    expect(usage.reduce((total, { callSeconds }) => total + callSeconds, 0)).toBeCloseTo(460, 0);
    await recover(store, now);
    expect((await store.usage(today(new Date(startedAgo(100))))).callSeconds).toBeLessThanOrEqual(460);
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
