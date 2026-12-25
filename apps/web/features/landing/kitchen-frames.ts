// Browsers keep these pictures for days. If the shot changes, give its folder a new name.
/** The kitchen shot was rendered as 96 evenly spaced pictures, plus some in between where the camera moves fastest. */
const LAST = 95;

function every(step: number, from: number, to: number): number[] {
  return Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, index) => from + index * step);
}

export interface FrameSet {
  folder: string;
  /** Where each picture belongs on the scroll, from 0 to 1. Its index is its file name. */
  places: number[];
  /** Which part of the picture stays in view when the screen is narrower than it: at the start, and up close. */
  focus: [start: number, close: number];
}

const onScroll = (frames: number[]) => frames.map((frame) => frame / LAST);

export const WIDE: FrameSet = {
  folder: "/landing/kitchen-wide",
  places: onScroll([0, 2, ...every(0.5, 4, 35.5), ...every(2, 37, 95)]),
  focus: [0.55, 0.22],
};

export const TALL: FrameSet = {
  folder: "/landing/kitchen-tall",
  places: onScroll([0, 2, ...every(1, 4, 35), ...every(2, 37, 95)]),
  focus: [0.5, 0.5],
};

/** Where the close-up begins and ends. */
const MOVE = { from: 0.05, to: 0.36 };
/** One still for each part of the story: the kitchen, the ringing phone, the call, the message, the yes. */
const STILLS = [0, 0.37, 0.52, 0.8, 1];

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export const pictureUrl = (set: FrameSet, index: number) => `${set.folder}/${String(index).padStart(2, "0")}.webp`;

export function nearest(places: number[], place: number): number {
  return places.reduce((best, each, index) => (Math.abs(each - place) < Math.abs(places[best]! - place) ? index : best), 0);
}

/** Scroll places halfway between one part of the story and the next, as scene.tsx spaces them. */
const TURNS = [0.17, 0.44, 0.63, 0.86];

/** For people who don't want motion: the picture changes with the story, and the camera doesn't fly. */
export function stillAt(place: number): number {
  return STILLS[TURNS.filter((turn) => place >= turn).length]!;
}

export const stillPlaces = (): number[] => [...STILLS];

export function focusAt(set: FrameSet, place: number): number {
  const along = clamp((place - MOVE.from) / (MOVE.to - MOVE.from));
  const eased = along * along * (3 - 2 * along);
  return set.focus[0] + (set.focus[1] - set.focus[0]) * eased;
}

/** Every 16th picture first, then the gaps, so a fast scroll always has something close to show. */
export function loadingOrder(count: number): number[] {
  const order = new Set<number>([0, count - 1]);
  for (let step = 16; step >= 1; step /= 2) for (let index = 0; index < count; index += step) order.add(index);
  return [...order];
}

/** How far a section has been scrolled through, from 0 to 1. */
export function scrolledThrough(top: number, height: number, screen: number): number {
  return height <= screen ? 0 : clamp(-top / (height - screen));
}
