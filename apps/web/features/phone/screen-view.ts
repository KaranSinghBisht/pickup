/** What the phone can show. "ringing" and "rosa" are phones being rung; the rest are Pickup's own screens. */
export type SceneName = "ringing" | "call" | "message" | "agreed" | "rosa" | "stopped";

/** One screen, or the change from one to the next. */
export interface ScreenView {
  from: SceneName;
  to: SceneName;
  /** 0 shows `from`; 1 shows `to`; in between, the next one is sliding up over the last. */
  amount: number;
  /** Seconds of the example call that have been heard, which decides how much of it is written down. */
  heard: number;
}

export const clamp01 = (value: number): number => Math.min(Math.max(value, 0), 1);

/** 0 before `from`, 1 after `to`, easing in and out between them. */
export function ramp(value: number, from: number, to: number): number {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

/** Fast at first, then settling: how a sheet comes up. */
export function settle(value: number, from: number, to: number): number {
  return 1 - (1 - clamp01((value - from) / (to - from))) ** 4;
}

export const showing = (scene: SceneName, heard = Infinity): ScreenView => ({ from: scene, to: scene, amount: 0, heard });

/** What the first phone plays, over and over: when each screen comes up. */
const LOOP: readonly (readonly [at: number, scene: SceneName])[] = [[0, "ringing"], [3.2, "call"], [8.2, "message"], [12.4, "agreed"]];
export const LOOP_SECONDS = 16.5;
const CHANGE = 0.7;
/** The call plays faster than life in the loop, so its lines can be seen arriving. */
const CALL_SPEED = 8;

export function viewAt(seconds: number): ScreenView {
  const t = seconds % LOOP_SECONDS;
  const index = LOOP.findLastIndex(([at]) => t >= at);
  const [at, to] = LOOP[index] ?? LOOP[0]!;
  const from = LOOP[(index + LOOP.length - 1) % LOOP.length]![1];
  const amount = seconds < CHANGE ? 1 : settle(t, at, at + CHANGE);
  return { from, to, amount, heard: Math.max(0, t - LOOP[1]![0]) * CALL_SPEED };
}

/** The view partway between two rests of the phone. */
export function mixViews(from: ScreenView, to: ScreenView, amount: number): ScreenView {
  if (amount <= 0) return from;
  if (amount >= 1) return to;
  const [last, next] = [from.amount > 0.5 ? from.to : from.from, to.amount > 0.5 ? to.to : to.from];
  return { from: last, to: next, amount: last === next ? 0 : amount, heard: amount < 0.5 ? from.heard : to.heard };
}
