import { EXAMPLE_LINES, type ExampleLine } from "@/features/landing/example-lines";
import { INK, SCREEN, type Brush } from "./screen-brush";

const MIDDLE = SCREEN.width / 2;

interface Ringing {
  name: string;
  under: string;
  initial: string;
  sky: readonly [string, string];
}

export const TO_DANA: Ringing = { name: "(512) 555-0142", under: "Austin, Texas", initial: "", sky: ["#5da0f2", "#2458c9"] };
export const TO_ROSA: Ringing = { name: "Austin Plumbing", under: "is calling you", initial: "A", sky: ["#ff9a63", "#c13fd0"] };

/** A phone being rung: who it is, and the two buttons every phone has. */
export function drawRinging({ pen, box, write }: Brush, { name, under, initial, sky }: Ringing, seconds: number): void {
  const wash = pen.createLinearGradient(0, 0, 60, SCREEN.height);
  wash.addColorStop(0, sky[0]);
  wash.addColorStop(1, sky[1]);
  pen.fillStyle = wash;
  pen.fillRect(0, 0, SCREEN.width, SCREEN.height);
  write("Incoming call", MIDDLE, 142, { size: 21, weight: 500, align: "center", colour: "#ffffffdd" });
  for (const ring of [0, 1, 2]) {
    const along = (seconds * 0.55 + ring / 3) % 1;
    circle(pen, 246, 46 + along * 58, `rgb(255 255 255 / ${(0.3 * (1 - along)).toFixed(3)})`);
  }
  circle(pen, 246, 46, "#ffffff");
  if (initial) write(initial, MIDDLE, 262, { size: 46, wide: true, align: "center", colour: sky[1] });
  else drawPerson(pen, sky[1]);
  write(name, MIDDLE, 372, { size: 38, wide: true, align: "center", colour: INK.white });
  write(under, MIDDLE, 408, { size: 21, weight: 500, align: "center", colour: "#ffffffdd" });
  const shake = Math.sin(seconds * 26) * 0.16 * Math.max(0, Math.sin(seconds * 3.2));
  answerButton(pen, 104, "#ff5a4f", 2.36);
  answerButton(pen, 286, "#38c767", shake);
  write("Decline", 104, 756, { size: 17, weight: 500, align: "center", colour: INK.white });
  write("Answer", 286, 756, { size: 17, weight: 500, align: "center", colour: INK.white });
  box(MIDDLE - 66, 818, 132, 5, 3, "#ffffffcc");
}

function circle(pen: CanvasRenderingContext2D, y: number, radius: number, colour: string, x = MIDDLE): void {
  pen.beginPath();
  pen.arc(x, y, radius, 0, Math.PI * 2);
  pen.fillStyle = colour;
  pen.fill();
}

function drawPerson(pen: CanvasRenderingContext2D, colour: string): void {
  circle(pen, 233, 13, colour);
  pen.beginPath();
  pen.arc(MIDDLE, 273, 23, Math.PI, 0);
  pen.closePath();
  pen.fill();
}

/** Lucide's phone (ISC licence), the icon the site uses. */
const HANDSET =
  "M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384";

function answerButton(pen: CanvasRenderingContext2D, x: number, colour: string, turned: number): void {
  circle(pen, 690, 38, colour, x);
  pen.save();
  pen.translate(x, 690);
  pen.rotate(turned);
  pen.scale(1.45, 1.45);
  pen.translate(-12, -12);
  pen.fillStyle = INK.white;
  pen.fill(new Path2D(HANDSET));
  pen.restore();
}

const PAD = 14;
const WIDE = 300;
const LETTERS = { size: 20.5, weight: 600 } as const;
const UNDER = { size: 16.5, weight: 400 } as const;

interface Bubble {
  line: ExampleLine;
  words: string[];
  english: string[];
  height: number;
}

function bubbleOf({ wrap }: Brush, line: ExampleLine): Bubble {
  const words = wrap(line.text, WIDE - PAD * 2, LETTERS);
  const english = line.english ? wrap(line.english, WIDE - PAD * 2, UNDER) : [];
  return { line, words, english, height: PAD * 1.5 + words.length * 24 + (english.length ? 4 + english.length * 20.5 : 0) };
}

function drawBubble({ box, write }: Brush, { line, words, english, height }: Bubble, y: number): void {
  const isRosa = line.who === "rosa";
  const x = isRosa ? 16 : SCREEN.width - WIDE - 16;
  box(x, y, WIDE, height, isRosa ? [18, 18, 18, 5] : [18, 18, 5, 18], isRosa ? INK.slip : INK.white);
  words.forEach((each, index) => write(each, x + PAD, y + 28 + index * 24, { ...LETTERS, colour: isRosa ? INK.ink : INK.carbon }));
  const under = y + 28 + words.length * 24;
  english.forEach((each, index) => write(each, x + PAD, under + index * 20.5, { ...UNDER, colour: isRosa ? INK.ink : INK.soft }));
}

const FLOOR = 800;
const CEILING = 138;

/** The call as it is written down, newest at the foot, in Rosa's language with English under it. */
export function drawCall(brush: Brush, heard: number, seconds: number): void {
  const { pen, box, write } = brush;
  box(0, 0, SCREEN.width, SCREEN.height, 0, INK.desk);
  const said = EXAMPLE_LINES.filter((line) => line.from <= heard).map((line) => bubbleOf(brush, line));
  const newest = said.at(-1);
  // The line just said pushes the others up as it arrives.
  const arrived = newest ? Math.min(1, (heard - newest.line.from) / 0.6) : 1;
  // A short call starts under the heading; a longer one keeps its newest words at the foot.
  const all = said.reduce((sum, { height }) => sum + height + 12, 0);
  let foot = Math.min(FLOOR, CEILING + 8 + all) + (newest ? (1 - arrived) ** 3 * (newest.height + 12) : 0);
  for (const bubble of [...said].reverse()) {
    if (foot < CEILING - 40) break;
    drawBubble(brush, bubble, foot - bubble.height);
    foot -= bubble.height + 12;
  }
  box(0, 0, SCREEN.width, CEILING, 0, INK.carbon);
  write("Pickup is on the phone", 22, 88, { size: 24, wide: true, colour: INK.white });
  pen.globalAlpha = 0.55 + 0.45 * Math.sin(seconds * 4);
  circle(pen, 110, 5.5, INK.slip, 28);
  pen.globalAlpha = 1;
  write("Rosa Medina, in Spanish", 42, 116, { size: 17, weight: 500, colour: "#ffffffdd" });
}
