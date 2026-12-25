import { isPoseName, type PoseName } from "./pose";
import type { Place } from "./track";

/** One rest of the phone: how it is held, and the box it stands in, as it is in the window now. */
export interface Cue {
  pose: PoseName;
  slot: string;
  place(): Place;
}

export interface Layout {
  cues: Cue[];
  /** How far the page is scrolled when the phone rests at each cue. */
  rests: number[];
  /** Where the phone starts, before it rises to the first cue. Null when it starts at its first rest. */
  floor: (() => Place) | null;
}

export const FLOOR = "floor";

function boxOf(element: HTMLElement): Place {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2, width: box.width, height: box.height };
}

/**
 * How far the page is scrolled when the phone rests at `part`. A slot that scrolls with the page rests in
 * the middle of the window. A pinned slot waits for its words, which are read in the middle of what it
 * leaves free: beside it that is the whole window, and under it the rest of the window.
 */
function restOf(part: HTMLElement, slot: HTMLElement): number {
  const tall = window.innerHeight;
  const pinned = slot.closest<HTMLElement>("[data-phone-pinned]");
  if (!pinned) return Math.max(0, window.scrollY + boxOf(slot).y - tall / 2);
  const foot = parseFloat(getComputedStyle(pinned).top) + pinned.offsetHeight;
  const line = foot > tall * 0.9 ? tall / 2 : (foot + tall) / 2;
  return window.scrollY + boxOf(part).y - line;
}

/**
 * Reads the page's own marks. `data-phone-cue` on a part names the pose, and `data-in` the slot it stands in:
 * an empty box marked `data-phone-slot`. A part or a slot that isn't shown at this width is left out.
 */
export function layoutOf(root: HTMLElement): Layout {
  const isShown = (element: HTMLElement) => element.getClientRects().length > 0;
  const slots = new Map([...root.querySelectorAll<HTMLElement>("[data-phone-slot]")].filter(isShown).map((slot) => [slot.dataset.phoneSlot, slot]));
  const found = [...root.querySelectorAll<HTMLElement>("[data-phone-cue]")].filter(isShown).flatMap((part) => {
    const { phoneCue: pose, in: name = "" } = part.dataset;
    const slot = slots.get(name);
    return slot && isPoseName(pose) ? [{ pose, slot: name, place: () => boxOf(slot), rest: restOf(part, slot) }] : [];
  });
  const floor = slots.get(FLOOR);
  return {
    cues: found,
    rests: found.map(({ rest }) => rest),
    floor: floor && found[0]?.slot !== FLOOR ? () => boxOf(floor) : null,
  };
}
