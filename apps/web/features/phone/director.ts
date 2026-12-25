import { EXAMPLE_LENGTH } from "@/features/landing/example-lines";
import { watchHand, type Hand } from "./hand";
import { layoutOf, type Cue, type Layout } from "./layout";
import { mixPoses, POSES, type Pose } from "./pose";
import { LOOP_SECONDS, mixViews, ramp, showing, viewAt, type ScreenView } from "./screen-view";
import type { PhoneSignals } from "./signals";
import type { Stage } from "./stage";
import { betweenRests, ease, mixPlaces, type Between, type Place } from "./track";

/** Seconds between pictures while only the screen and a slow sway are moving. */
const RESTING_GAP = 1 / 31;
/** Above this many seconds a picture, the phone is drawn with fewer pixels. Phones saving power show 30 a second, which is fine. */
const SLOW_PICTURE = 1 / 26;
/** It plays twice, then rests on the last screen: words that never stop changing are hard to read beside. */
const PLAYS = 2 * LOOP_SECONDS - 0.8;
/** It rings on the floor first, then rises. In seconds. */
const RISE = { from: 1.5, to: 3.1 };
/** Below this width the page is one column, and the phone would cross the words on its way. */
const ONE_COLUMN = 1024;
/** Before anyone presses play, the phone shows the call up to Rosa's first answer. */
const UNHEARD = 12.3;

/** The most dots to draw. It covers the whole window, and a 4K one at full sharpness would be too much for a small laptop. */
const MOST_DOTS = 8e6;

interface Moving {
  /** Seconds since the phone came up. */
  age: number;
  /** Seconds of the story played, since the phone was last elsewhere. */
  played: number;
  isPlaying: boolean;
  /** How far the page was scrolled, a moment behind the real scroll. */
  scroll: number;
  last: number;
  drawn: number;
  /** A running average of the seconds between pictures while scrolling. */
  pace: number;
  /** The sharpest it may be drawn. It drops when pictures come too slowly. */
  sharpness: number;
}

interface Scene {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  stage: Stage;
  hand: Hand;
  signals: PhoneSignals;
  /** The person asked for less motion: whole poses, whole screens, no loops. */
  isStill: boolean;
  moving: Moving;
  layout: Layout;
}

/**
 * Moves the phone down the page: every picture, it finds which two rests the scroll is between, mixes
 * their poses and places, and draws. Returns how to stop it.
 */
export function direct(root: HTMLElement, canvas: HTMLCanvasElement, stage: Stage, signals: PhoneSignals): () => void {
  const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const moving: Moving = {
    // Someone who opens the page part-way down has missed the phone rising off the floor.
    age: window.scrollY > window.innerHeight / 2 ? RISE.to : 0, played: 0, isPlaying: true, scroll: window.scrollY, last: performance.now() / 1000, drawn: -1, pace: 1 / 60,
    sharpness: Math.min(window.devicePixelRatio, 2),
  };
  const scene: Scene = { root, canvas, stage, hand: watchHand(root, isStill), signals, isStill, moving, layout: layoutOf(root) };
  fit(scene);
  const sizes = new ResizeObserver(() => {
    fit(scene);
    // A new size empties the canvas, after this frame has been drawn.
    draw(scene, performance.now() / 1000);
  });
  sizes.observe(root);
  sizes.observe(canvas);
  let asked = 0;
  const tick = (now: number) => {
    asked = requestAnimationFrame(tick);
    step(scene, now / 1000);
  };
  asked = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(asked);
    sizes.disconnect();
    scene.hand.stop();
  };
}

/** Reads the page's marks again and fits the picture to the window. */
function fit(scene: Scene): void {
  const { root, canvas, stage, moving } = scene;
  scene.layout = layoutOf(root);
  const [width, height] = [canvas.clientWidth, canvas.clientHeight];
  const affordable = Math.max(1, Math.sqrt(MOST_DOTS / Math.max(width * height, 1)));
  stage.fit(width, height, Math.min(moving.sharpness, affordable));
  moving.drawn = -1;
}

/** One tick: catches up, then draws if anything moved or the screen is due its next picture. */
function step(scene: Scene, seconds: number): void {
  const { moving, isStill } = scene;
  const elapsed = Math.min(Math.max(seconds - moving.last, 0), 0.1);
  moving.last = seconds;
  moving.age += elapsed;
  const isBusy = follow(scene, elapsed) || (scene.layout.floor !== null && moving.age < RISE.to + 0.2);
  moving.played = moving.isPlaying ? Math.min(moving.played + elapsed, PLAYS) : 0;
  if (!isBusy && seconds - moving.drawn < (isStill ? 0.25 : RESTING_GAP)) return;
  if (isBusy && isSlow(moving, elapsed)) fit(scene);
  moving.drawn = seconds;
  draw(scene, seconds);
}

/** Catches up with the scroll and the hand. True while either is still moving. */
function follow({ moving, hand, isStill }: Scene, elapsed: number): boolean {
  const goal = window.scrollY;
  const before = moving.scroll;
  const caught = isStill ? goal : ease(before, goal, 11, elapsed);
  moving.scroll = Math.abs(goal - caught) < 0.3 ? goal : caught;
  return hand.settle(elapsed) || moving.scroll !== before || goal !== before;
}

/** Lowers the sharpness when pictures keep coming too slowly. */
function isSlow(moving: Moving, elapsed: number): boolean {
  moving.pace += (elapsed - moving.pace) * 0.04;
  if (moving.pace < SLOW_PICTURE || moving.sharpness <= 1) return false;
  moving.pace = 1 / 60;
  moving.sharpness = Math.max(1, moving.sharpness * 0.75);
  return true;
}

function draw({ stage, layout, moving, hand, signals, isStill }: Scene, seconds: number): void {
  const between = betweenRests(layout.rests, moving.scroll);
  const [from, to] = [layout.cues[between.from], layout.cues[between.to]];
  if (!from || !to) return;
  const amount = isStill || !travels(from, to) ? Math.round(between.amount) : between.amount;
  const risen = isStill || !layout.floor ? 1 : ramp(moving.age, RISE.from, RISE.to);
  const rest = mixPoses(POSES[from.pose], POSES[to.pose], amount);
  const pose = risen < 1 ? { ...mixPoses(POSES.floor, rest, risen), screen: rest.screen } : rest;
  const place = placeOf(layout, { ...between, amount }, risen);
  moving.isPlaying = pose.playing > 0;
  stage.show({
    pose: { ...pose, screen: screenOf(pose, moving, signals, isStill) },
    place: isStill ? place : swayed(place, seconds, risen),
    seconds: isStill ? 0 : seconds,
    nudge: hand.nudge(),
    stopped: signals.stopped,
  });
}

/** On a narrow page the phone would cross the words, so each box has it in turn instead. */
function travels(from: Cue, to: Cue): boolean {
  return window.innerWidth >= ONE_COLUMN || from.slot === to.slot;
}

function placeOf(layout: Layout, { from, to, amount }: Between, risen: number): Place {
  const place = mixPlaces(layout.cues[from]!.place(), layout.cues[to]!.place(), amount);
  return layout.floor && risen < 1 ? mixPlaces(layout.floor(), place, risen) : place;
}

/** What is on the screen: the pose's own, the story being played, or the call being heard. */
function screenOf(pose: Pose, moving: Moving, { heard }: PhoneSignals, isStill: boolean): ScreenView {
  const played = isStill ? showing("agreed") : viewAt(moving.played);
  const screen = pose.playing > 0 ? mixViews(pose.screen, played, pose.playing) : pose.screen;
  if (pose.following === 0) return screen;
  const written: ScreenView = heard === null
    ? showing("call", UNHEARD)
    : { from: "call", to: "message", amount: ramp(heard, EXAMPLE_LENGTH - 0.9, EXAMPLE_LENGTH - 0.2), heard };
  return mixViews(screen, written, pose.following);
}

/** A slow rise and fall, so it hangs in the air. */
function swayed(place: Place, seconds: number, risen: number): Place {
  return { ...place, y: place.y + Math.sin(seconds * 0.9) * 0.007 * place.height * risen };
}
