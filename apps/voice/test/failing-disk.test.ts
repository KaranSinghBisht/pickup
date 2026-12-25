import { readFile } from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { recoverCalls } from "../src/call/recover.js";
import { newCall } from "../src/call/record.js";
import { ScriptBrain } from "../src/brain/script/script-brain.js";
import { MemoryStore } from "../src/store/memory.js";
import { business, FakeModel, silentLog, startLine } from "./helpers.js";

/** A store whose disk can fill up. What it holds in memory still changes, as with the real one. */
class FullDisk extends MemoryStore {
  isFull = false;
  protected override async persist(): Promise<void> {
    if (this.isFull) throw new Error("ENOSPC: no space left on device");
  }
}

describe("when the disk is full", () => {
  const unhandled = vi.fn();
  beforeEach(() => void process.on("unhandledRejection", unhandled));
  afterEach(() => {
    process.off("unhandledRejection", unhandled);
    unhandled.mockReset();
  });
  const settled = () => new Promise((resolve) => setTimeout(resolve, 20));

  it("keeps talking to the caller", async () => {
    const store = new FullDisk();
    const line = await startLine({ store, brain: new FakeModel(["Where is the door?", "And your name?"]) });
    store.isFull = true;
    await line.say("My kitchen door is stuck");
    await line.say("In Hyde Park");
    expect(line.spoken()).toContain("And your name?");
    expect(line.spoken()).not.toContain("Goodbye");
  });

  it("ends the call without stopping the server", async () => {
    const store = new FullDisk();
    const line = await startLine({ store });
    await line.say("My kitchen door is stuck");
    store.isFull = true;
    await expect(line.session.close()).resolves.toBeUndefined();
    await settled();
    expect(unhandled).not.toHaveBeenCalled();
  });

  it("still closes the other calls when the server stops", async () => {
    const store = new FullDisk();
    const line = await startLine({ store });
    const other = await line.calls.start({ business: business(), channel: "practice", wire: { send: () => undefined }, admission: null });
    store.isFull = true;
    await expect(line.calls.closeAll()).resolves.toBeUndefined();
    expect(other.call.endedAt).not.toBeNull();
  });

  it("keeps a message that was written before the disk filled up", async () => {
    const store = new FullDisk();
    const line = await startLine({ store });
    await line.say("My kitchen door is stuck");
    store.isFull = true;
    await line.session.close();
    store.isFull = false;
    expect((await store.getCall(line.session.call.id))?.summary?.text).toBeTruthy();
    expect((await store.getCall(line.session.call.id))?.status).toBe("ready");
  });
});

describe("a call the server dropped", () => {
  const cut = async (words: string[], change: object = {}) => {
    const store = new MemoryStore();
    await store.saveBusiness(business());
    const call = newCall({ id: "cut", business: business(), channel: "practice", brain: "claude", now: new Date("2026-12-22T06:00:00Z") });
    const turns = words.map((text, index) => ({
      id: `t${index}`, who: "caller" as const, text, lang: "en" as const, at: `2026-12-22T06:0${index + 1}:00.000Z`,
      source: "caller" as const, interrupted: false, translated: null,
    }));
    await store.saveCall({ ...call, callerLanguage: "en", transcript: turns, ...change });
    return store;
  };
  const recover = (store: MemoryStore) => recoverCalls({ store, backup: new ScriptBrain(), log: silentLog }, 360);

  it("still leaves the owner a message", async () => {
    const store = await cut(["My kitchen door is stuck", "Hyde Park"]);
    expect(await recover(store)).toBe(1);
    const call = await store.getCall("cut");
    expect(call).toMatchObject({ status: "ready", endReason: "server_restarted", endedAt: "2026-12-22T06:02:00.000Z" });
    expect(call?.summary?.text).toContain("kitchen door");
  });

  it("is written up too when it had only just ended", async () => {
    const store = await cut(["My kitchen door is stuck"], { status: "summarising", endedAt: "2026-12-22T06:05:00.000Z", endReason: "completed" });
    await recover(store);
    expect(await store.getCall("cut")).toMatchObject({ status: "ready", endReason: "completed", endedAt: "2026-12-22T06:05:00.000Z" });
  });

  it("is only closed off when nobody spoke, or it was us calling", async () => {
    const silent = await cut([]);
    await recover(silent);
    expect(await silent.getCall("cut")).toMatchObject({ status: "failed", summary: null });
    const callback = await cut(["Yes"], { kind: "callback" });
    await recover(callback);
    expect(await callback.getCall("cut")).toMatchObject({ status: "failed" });
  });

  it("doesn't stop the server from starting when it can't be written up", async () => {
    const store = await cut(["My kitchen door is stuck"], { businessId: "gone" });
    expect(await recover(store)).toBe(1);
    expect(await store.getCall("cut")).toMatchObject({ status: "failed" });
  });
});

it("waits for the slowest write-up before the server is killed", async () => {
  const unit = await readFile(new URL("../deploy/pickup-voice.service", import.meta.url), "utf8");
  // One try and one retry of a minute each, in src/brain/claude/notes.ts.
  expect(Number(/TimeoutStopSec=(\d+)/.exec(unit)?.[1])).toBeGreaterThan(2 * 60);
});
