import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { isPoseName, mixPoses, POSES } from "../features/phone/pose";
import { LOOP_SECONDS, mixViews, ramp, showing, viewAt } from "../features/phone/screen-view";
import { betweenRests, ease, mixPlaces } from "../features/phone/track";

const WEB = path.join(import.meta.dirname, "..");
const pageCode = ["features/landing/kitchen.tsx", "features/landing/scene.tsx", "features/landing/sections.tsx"]
  .map((file) => readFileSync(path.join(WEB, file), "utf8")).join("\n");

describe("where the phone is as the page scrolls", () => {
  const rests = [0, 1000, 2000];

  it("rests at each part, and moves between them", () => {
    expect(betweenRests(rests, 0)).toEqual({ from: 0, to: 1, amount: 0 });
    expect(betweenRests(rests, 500).amount).toBeCloseTo(0.5);
    expect(betweenRests(rests, 1000)).toEqual({ from: 1, to: 2, amount: 0 });
    expect(betweenRests(rests, 9999)).toEqual({ from: 2, to: 2, amount: 0 });
  });

  it("stands still for the first and last fifth of every stretch", () => {
    expect(betweenRests(rests, 190).amount).toBe(0);
    expect(betweenRests(rests, 810).amount).toBe(1);
  });

  it("copes with a page that has no parts, or two in the same place", () => {
    expect(betweenRests([], 100)).toEqual({ from: 0, to: 0, amount: 0 });
    expect(betweenRests([0, 0, 500], 0).amount).toBe(0);
  });

  it("mixes two places by their middles and sizes", () => {
    const [left, right] = [{ x: 0, y: 10, width: 100, height: 200 }, { x: 100, y: 30, width: 300, height: 400 }];
    expect(mixPlaces(left, right, 0.5)).toEqual({ x: 50, y: 20, width: 200, height: 300 });
  });

  it("catches up by the same amount whatever the frame rate", () => {
    const slow = ease(0, 100, 11, 1 / 30);
    const fast = ease(ease(0, 100, 11, 1 / 60), 100, 11, 1 / 60);
    expect(fast).toBeCloseTo(slow);
    expect(ease(99.99999, 100, 11, 1)).toBe(100);
  });
});

describe("how the phone is held", () => {
  it("is exactly the pose at each end", () => {
    expect(mixPoses(POSES.hero, POSES.rings, 0)).toBe(POSES.hero);
    expect(mixPoses(POSES.hero, POSES.rings, 1)).toBe(POSES.rings);
  });

  it("changes screens behind its back when it turns right round", () => {
    const screenAt = (amount: number) => mixPoses(POSES.stopped, POSES.rosa, amount).screen;
    expect(screenAt(0.4)).toBe(POSES.stopped.screen);
    expect(screenAt(0.6)).toBe(POSES.rosa.screen);
  });

  it("knows its own poses and nothing else", () => {
    expect(isPoseName("hero")).toBe(true);
    expect(isPoseName("toString")).toBe(false);
    expect(isPoseName(undefined)).toBe(false);
  });
});

describe("what's on its screen", () => {
  const sceneAt = (seconds: number) => viewAt(seconds).to;

  it("plays the story in order, then starts again", () => {
    expect([1, 5, 10, 14, LOOP_SECONDS + 1].map(sceneAt)).toEqual(["ringing", "call", "message", "agreed", "ringing"]);
  });

  it("opens on the ringing phone, not on the end of the story", () => {
    expect(viewAt(0)).toMatchObject({ to: "ringing", amount: 1 });
  });

  it("slides from one screen to the next", () => {
    expect(mixViews(showing("message"), showing("agreed"), 0.5)).toMatchObject({ from: "message", to: "agreed", amount: 0.5 });
    expect(mixViews(showing("message"), showing("message"), 0.5).amount).toBe(0);
  });

  it("eases between two moments and stays put outside them", () => {
    expect([ramp(0, 1, 3), ramp(2, 1, 3), ramp(9, 1, 3)]).toEqual([0, 0.5, 1]);
  });
});

describe("the marks on the page", () => {
  it("has a slot for every part the phone stops at", () => {
    const slots = new Set([...pageCode.matchAll(/<PhoneSlot name="(\w+)"/g)].map(([, name]) => name));
    const asked = [...pageCode.matchAll(/data-in="(\w+)"/g)].map(([, name]) => name);
    expect(asked.length).toBeGreaterThan(0);
    expect(asked.filter((name) => !slots.has(name))).toEqual([]);
  });

  it("has a still picture for every pose that needs one, and no others", () => {
    const shown = [...pageCode.matchAll(/still="(\w+)"/g), ...pageCode.matchAll(/<WithPhone pose="(\w+)"/g)].map(([, name]) => `${name}.webp`);
    const folder = path.join(WEB, "public/landing/phone");
    expect(shown.filter((name) => !existsSync(path.join(folder, name)))).toEqual([]);
    expect(readdirSync(folder).toSorted()).toEqual([...new Set(shown)].toSorted());
  });
});
