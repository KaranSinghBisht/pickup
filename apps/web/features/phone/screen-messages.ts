import { EXAMPLE_FIELDS, EXAMPLE_MESSAGE } from "@/features/landing/example-lines";
import { RULE_CASES } from "@/features/landing/rule-cases";
import { INK, SCREEN, type Brush } from "./screen-brush";

const EDGE = 18;
const WIDTH = SCREEN.width - EDGE * 2;

function drawPage({ box, write }: Brush, title: string): void {
  box(0, 0, SCREEN.width, SCREEN.height, 0, INK.desk);
  box(0, 0, SCREEN.width, 112, 0, INK.carbon);
  write("Pickup", 22, 92, { size: 25, wide: true, colour: INK.white });
  write("Messages", SCREEN.width - 22, 91, { size: 17, weight: 600, align: "right", colour: "#ffffffdd" });
  write(title, EDGE, 162, { size: 31, wide: true, colour: INK.ink });
}

/** The pink slip Dana reads, in English. Returns where it ends. */
function drawSlip(brush: Brush, top: number): number {
  const { pen, box, write, paragraph } = brush;
  const letters = { size: 20, weight: 500, colour: INK.carbon, leading: 25.5 } as const;
  const lines = brush.wrap(EXAMPLE_MESSAGE.text, WIDTH - 36, letters).length;
  const height = 48 + EXAMPLE_FIELDS.length * 41 + 26 + lines * letters.leading;
  pen.save();
  pen.shadowColor = "rgb(27 26 74 / 0.3)";
  pen.shadowBlur = 40;
  pen.shadowOffsetY = 18;
  box(EDGE, top, WIDTH, height, 4, INK.slip);
  pen.restore();
  box(EDGE, top, WIDTH, 42, [4, 4, 0, 0], INK.slipLine);
  write("While you were out", EDGE + 18, top + 28, { size: 19, weight: 600 });
  EXAMPLE_FIELDS.forEach(({ label, value }, index) => {
    const y = top + 74 + index * 41;
    write(label, EDGE + 18, y, { size: 15.5, colour: INK.ink });
    pen.save();
    pen.beginPath();
    pen.rect(EDGE + 96, y - 26, WIDTH - 110, 34);
    pen.clip();
    write(value, EDGE + 100, y, { size: 18.5, weight: 650, colour: INK.carbon });
    pen.restore();
    box(EDGE + 18, y + 12, WIDTH - 36, 1.2, 0, INK.slipLine);
  });
  paragraph(EXAMPLE_MESSAGE.text, EDGE + 18, top + 78 + EXAMPLE_FIELDS.length * 41, WIDTH - 36, letters);
  return top + height;
}

function drawTick({ pen }: Brush, x: number, y: number, size: number, colour: string): void {
  pen.beginPath();
  pen.moveTo(x - size * 0.5, y + size * 0.02);
  pen.lineTo(x - size * 0.13, y + size * 0.38);
  pen.lineTo(x + size * 0.5, y - size * 0.36);
  pen.strokeStyle = colour;
  pen.lineWidth = size * 0.2;
  pen.lineCap = "round";
  pen.lineJoin = "round";
  pen.stroke();
}

export function drawMessage(brush: Brush): void {
  const { pen, box, write } = brush;
  drawPage(brush, "Rosa Medina");
  const under = drawSlip(brush, 186) + 50;
  write("What’s your answer?", EDGE, under, { size: 25, wide: true, colour: INK.ink });
  box(EDGE, under + 22, WIDTH, 62, 9, INK.answer);
  drawTick(brush, EDGE + 34, under + 53, 22, INK.white);
  write("Take the job", EDGE + 62, under + 60, { size: 21.5, weight: 650, colour: INK.white });
  ["I’ll call them back", "Turn it down"].forEach((label, index) => {
    const y = under + 96 + index * 66;
    pen.beginPath();
    pen.roundRect(EDGE + 1, y, WIDTH - 2, 56, 9);
    pen.strokeStyle = INK.rule;
    pen.lineWidth = 2;
    pen.stroke();
    write(label, EDGE + 24, y + 36, { size: 20, weight: 600 });
  });
}

export function drawAgreed(brush: Brush): void {
  const { pen, box, write } = brush;
  drawPage(brush, "Rosa Medina");
  box(EDGE, 186, WIDTH, 330, 12, INK.answer);
  pen.beginPath();
  pen.arc(EDGE + 44, 238, 20, 0, Math.PI * 2);
  pen.fillStyle = INK.white;
  pen.fill();
  drawTick(brush, EDGE + 44, 238, 19, INK.answer);
  write("The customer agreed", EDGE + 78, 246, { size: 22, weight: 650, colour: INK.white });
  write("You’re visiting Rosa Medina", EDGE + 24, 312, { size: 19, weight: 500, colour: "#ffffffe6" });
  ["Saturday,", "December 26", "9:00 AM"].forEach((line, index) =>
    write(line, EDGE + 24, 362 + index * 48, { size: 41, wide: true, colour: INK.white }));
  drawSlip(brush, 548);
}

const SAID = { size: 24, weight: 650, leading: 31 } as const;

function drawSaid(brush: Brush, text: string, y: number, look: { side: "left" | "right"; paper: string; ink: string; isStruck?: boolean }): number {
  const { box, write, wrap, pen } = brush;
  const width = 306;
  const x = look.side === "left" ? EDGE : SCREEN.width - EDGE - width;
  const lines = wrap(text, width - 36, SAID);
  const height = lines.length * SAID.leading + 30;
  box(x, y, width, height, look.side === "left" ? [18, 18, 18, 5] : [18, 18, 5, 18], look.paper);
  lines.forEach((line, index) => {
    const foot = y + 38 + index * SAID.leading;
    write(line, x + 18, foot, { ...SAID, colour: look.ink });
    if (look.isStruck) box(x + 14, foot - 10, pen.measureText(line).width + 8, 3.4, 2, INK.urgent);
  });
  return y + height;
}

/** What the caller said, what the AI wrote, and what the caller heard instead. */
export function drawStopped(brush: Brush, index: number): void {
  const { box, write, pen } = brush;
  const { asked, line, heard, tag: why } = RULE_CASES[index] ?? RULE_CASES[0]!;
  const label = (text: string, y: number, side: "left" | "right") =>
    write(text, side === "left" ? EDGE + 4 : SCREEN.width - EDGE - 4, y, { size: 17, weight: 500, align: side === "left" ? "start" : "right", colour: INK.soft });
  drawPage(brush, "The call");
  label("The caller", 206, "left");
  let y = drawSaid(brush, asked ?? line, 218, { side: "left", paper: INK.slip, ink: INK.ink });
  if (asked) {
    label("The AI wrote", y + 38, "right");
    y = drawSaid(brush, line, y + 50, { side: "right", paper: INK.white, ink: INK.soft, isStruck: true });
  }
  const tag = { size: 18, weight: 650, align: "right", colour: INK.white } as const;
  brush.wrap(why, SCREEN.width, tag);
  const width = pen.measureText(why).width + 30;
  box(SCREEN.width - EDGE - width, y + 16, width, 36, 18, asked ? INK.urgent : INK.answer);
  write(why, SCREEN.width - EDGE - 15, y + 40, tag);
  label("The caller heard", y + 92, "right");
  drawSaid(brush, heard, y + 104, { side: "right", paper: INK.carbon, ink: INK.white });
}
