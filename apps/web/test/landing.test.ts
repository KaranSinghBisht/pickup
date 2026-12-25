import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { EXAMPLE_FIELDS, EXAMPLE_LENGTH, EXAMPLE_LINES, EXAMPLE_MESSAGE, lineAt } from "../features/landing/example-lines";
import { focusAt, loadingOrder, nearest, pictureUrl, scrolledThrough, stillAt, stillPlaces, TALL, WIDE } from "../features/landing/kitchen-frames";

const PUBLIC = path.join(import.meta.dirname, "../public");

describe("the kitchen's pictures", () => {
  it.each([["wide", WIDE], ["tall", TALL]])("has a file for every place on the %s scroll, and no extra ones", (_, set) => {
    const missing = set.places.map((__, index) => pictureUrl(set, index)).filter((url) => !existsSync(path.join(PUBLIC, url)));
    expect(missing).toEqual([]);
    expect(readdirSync(path.join(PUBLIC, set.folder)).filter((name) => name.endsWith(".webp"))).toHaveLength(set.places.length);
  });

  it.each([["wide", WIDE], ["tall", TALL]])("runs the %s scroll from 0 to 1, always forwards", (_, set) => {
    expect(set.places[0]).toBe(0);
    expect(set.places.at(-1)).toBe(1);
    expect(set.places.every((place, index) => index === 0 || place > set.places[index - 1]!)).toBe(true);
  });

  it("loads every picture once, starting with the first and last", () => {
    const order = loadingOrder(96);
    expect(order.slice(0, 2)).toEqual([0, 95]);
    expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: 96 }, (_, index) => index));
  });

  it("shows the closest picture it has", () => {
    expect(nearest([0, 0.5, 1], 0.7)).toBe(1);
    expect(nearest([0, 0.5, 1], 0.8)).toBe(2);
    expect(nearest([0.4], 0)).toBe(0);
  });

  it("gives people who don't want motion one still for each part of the story", () => {
    const seen = new Set([0, 1 / 3, 5 / 9, 7 / 9, 1].map(stillAt));
    expect([...seen]).toEqual(stillPlaces());
  });

  it("keeps the phone in view as the camera gets close", () => {
    expect(focusAt(WIDE, 0)).toBe(WIDE.focus[0]);
    expect(focusAt(WIDE, 0.36)).toBeCloseTo(WIDE.focus[1]);
    expect(focusAt(WIDE, 1)).toBeCloseTo(WIDE.focus[1]);
  });
});

describe("how far the page has scrolled", () => {
  it("goes from 0 at the top to 1 when the section ends", () => {
    expect(scrolledThrough(0, 5000, 1000)).toBe(0);
    expect(scrolledThrough(-2000, 5000, 1000)).toBe(0.5);
    expect(scrolledThrough(-4500, 5000, 1000)).toBe(1);
  });
  it("stays at 0 when the section fits the screen", () => expect(scrolledThrough(-10, 800, 900)).toBe(0));
});

describe("the example call", () => {
  it("follows the recording in order", () => {
    EXAMPLE_LINES.forEach((line, index) => {
      expect(line.to).toBeGreaterThan(line.from);
      expect(line.from).toBeGreaterThanOrEqual(EXAMPLE_LINES[index - 1]?.to ?? 0);
    });
    expect(EXAMPLE_LINES.at(-1)!.to).toBeLessThanOrEqual(EXAMPLE_LENGTH);
  });

  it("keeps the last line up during a pause", () => {
    expect(lineAt(0)).toBe(0);
    expect(lineAt(EXAMPLE_LINES[2]!.to + 0.1)).toBe(2);
    expect(lineAt(EXAMPLE_LINES[3]!.from)).toBe(3);
    expect(lineAt(EXAMPLE_LENGTH)).toBe(EXAMPLE_LINES.length - 1);
  });

  it("writes nothing on the slip before Rosa has said it", () => {
    const said = (at: number) => EXAMPLE_LINES.filter((line) => line.who === "rosa" && line.from <= at).map((line) => line.english).join(" ");
    const at = Object.fromEntries(EXAMPLE_FIELDS.map((field) => [field.label, said(field.at)]));
    expect(at.From).toContain("Rosa Medina");
    expect(at.About).toContain("dripping under the sink");
    expect(at.Where).toContain("East 7th Street");
    expect(at["Best time"]).toContain("Today after four");
    expect(EXAMPLE_MESSAGE.at).toBeLessThan(EXAMPLE_LENGTH);
  });

  it("has English under every line that isn't English", () => {
    expect(EXAMPLE_LINES.filter((line) => line.lang !== "en" && !line.english)).toEqual([]);
  });
});
