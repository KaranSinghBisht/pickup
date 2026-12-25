import { ease } from "./track";

/** How a hand or a pointer turns the phone. */
export interface Hand {
  /** Degrees aside, and degrees up. */
  nudge(): readonly [number, number];
  /** Moves towards where it is headed. True while it still has a way to go. */
  settle(elapsed: number): boolean;
  stop(): void;
}

const PER_PIXEL = 0.42;
/** How far the phone leans after a pointer that only passes over the page. */
const GLANCE = [7, 4] as const;
/** How long a turn stays after it is let go, in milliseconds. */
const STAY = 1400;

/**
 * Drag on a slot to turn the phone; it comes back by itself a moment after it is let go. A mouse
 * passing over the page tilts it a little. Scrolling by touch still works: only a sideways drag turns.
 */
export function watchHand(root: HTMLElement, isStill: boolean): Hand {
  let held: { x: number; turn: number } | null = null;
  let released = 0;
  const goal = { turn: 0, glanceX: 0, glanceY: 0 };
  const now = { turn: 0, tip: 0 };
  const down = (event: PointerEvent) => {
    const isOnPhone = event.target instanceof Element && event.target.closest("[data-phone-slot]");
    if (isOnPhone && event.button === 0) held = { x: event.clientX, turn: goal.turn };
  };
  const move = (event: PointerEvent) => {
    if (held) goal.turn = held.turn + (event.clientX - held.x) * PER_PIXEL;
    if (event.pointerType !== "mouse" || isStill) return;
    goal.glanceX = (event.clientX / window.innerWidth - 0.5) * 2 * GLANCE[0];
    goal.glanceY = (event.clientY / window.innerHeight - 0.5) * 2 * GLANCE[1];
  };
  const up = () => {
    if (!held) return;
    held = null;
    released = performance.now();
  };
  const events = new AbortController();
  const options = { signal: events.signal, passive: true };
  root.addEventListener("pointerdown", down, options);
  window.addEventListener("pointermove", move, options);
  window.addEventListener("pointerup", up, options);
  window.addEventListener("pointercancel", up, options);
  return {
    nudge: () => [now.turn, now.tip],
    settle: (elapsed) => {
      if (!held && goal.turn !== 0 && performance.now() - released > STAY) goal.turn = 0;
      const [turn, tip] = [now.turn, now.tip];
      now.turn = ease(turn, goal.turn + goal.glanceX, held ? 16 : 4, elapsed);
      now.tip = ease(tip, goal.glanceY, 4, elapsed);
      return Math.abs(now.turn - turn) > 0.004 || Math.abs(now.tip - tip) > 0.004;
    },
    stop: () => events.abort(),
  };
}
