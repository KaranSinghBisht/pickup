import type { CanvasTexture } from "three";
import { picture } from "./materials";
import { INK, SCREEN, screenBrush, type Brush } from "./screen-brush";
import { drawCall, drawRinging, TO_DANA, TO_ROSA } from "./screen-calls";
import { drawAgreed, drawMessage, drawStopped } from "./screen-messages";
import type { SceneName, ScreenView } from "./screen-view";

/** The phone's screen, drawn on a canvas that the model wears. */
export interface LiveScreen {
  texture: CanvasTexture;
  /** Draws it again, only when it would look different, and not more often than it needs. */
  show(view: ScreenView, seconds: number, stopped: number): void;
}

/** Pictures a second: giving the graphics card a new screen is the dearest part of a frame. */
const RATE = 24;
const MOVING: readonly SceneName[] = ["ringing", "rosa", "call"];

function drawScene(brush: Brush, scene: SceneName, { heard }: ScreenView, seconds: number, stopped: number): void {
  if (scene === "ringing") drawRinging(brush, TO_DANA, seconds);
  if (scene === "rosa") drawRinging(brush, TO_ROSA, seconds);
  if (scene === "call") drawCall(brush, heard, seconds);
  if (scene === "message") drawMessage(brush);
  if (scene === "agreed") drawAgreed(brush);
  if (scene === "stopped") drawStopped(brush, stopped);
}

/** The hour and the battery, over whatever is showing. Every screen is dark at its head. */
function drawStatusBar({ pen, box, write }: Brush): void {
  write("10:32", 54, 41, { size: 18, weight: 650, align: "center", colour: INK.white });
  pen.strokeStyle = "#ffffff88";
  pen.lineWidth = 1.2;
  pen.beginPath();
  pen.roundRect(318, 27, 26, 13, 4);
  pen.stroke();
  box(320, 29, 19, 9, 2.4, INK.white);
  box(345.5, 31, 2, 5, 1, "#ffffff88");
  for (let bar = 0; bar < 4; bar += 1) box(292 + bar * 5, 36 - bar * 2.6, 3.4, 4 + bar * 2.6, 1, INK.white);
}

/** The next screen comes up over the last one from the foot, with round corners, as sheets do on a phone. */
function drawView(brush: Brush, view: ScreenView, seconds: number, stopped: number): void {
  const { pen } = brush;
  const { from, to, amount } = view;
  if (amount < 1) drawScene(brush, from, view, seconds, stopped);
  if (amount > 0) {
    const top = SCREEN.height * (1 - amount);
    pen.save();
    pen.beginPath();
    pen.roundRect(0, top, SCREEN.width, SCREEN.height, 34 * (1 - amount));
    pen.clip();
    pen.translate(0, top);
    drawScene(brush, to, view, seconds, stopped);
    pen.restore();
  }
  drawStatusBar(brush);
}

export function createLiveScreen(face: string, sharpness: number): LiveScreen {
  const canvas = document.createElement("canvas");
  // A small window holds a small phone, which needs fewer points.
  const scale = window.innerWidth < 640 ? 1.6 : 2.2;
  canvas.width = Math.round(SCREEN.width * scale);
  canvas.height = Math.round(SCREEN.height * scale);
  const pen = canvas.getContext("2d");
  pen?.scale(scale, scale);
  const brush = pen && screenBrush(pen, face);
  const texture = picture(canvas, sharpness);
  let look = "";
  let drawnAt = -Infinity;
  return {
    texture,
    show: (view, seconds, stopped) => {
      const isMoving = MOVING.includes(view.to) || (view.amount < 1 && MOVING.includes(view.from));
      // Only the call is written down as it's heard. The other screens look the same however far it is.
      const heard = view.from === "call" || view.to === "call" ? Math.min(view.heard, 999).toFixed(2) : "";
      const next = [view.from, view.to, view.amount.toFixed(3), heard, stopped, isMoving ? Math.floor(seconds * RATE) : 0].join();
      // By the real clock: `seconds` stands still for people who asked for less motion.
      const now = performance.now() / 1000;
      if (!brush || next === look || now - drawnAt < 0.9 / RATE) return;
      look = next;
      drawnAt = now;
      drawView(brush, view, seconds, stopped);
      texture.needsUpdate = true;
    },
  };
}
