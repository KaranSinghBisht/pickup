import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CALLBACK_LINES, spokenTime } from "../../voice/src/call/callback-lines";
import { tidyEnds } from "../../voice/src/text";
import { ANSWER_LINES } from "../features/landing/answer-lines";
import { EXAMPLE_FIELDS, EXAMPLE_LENGTH, EXAMPLE_LINES, EXAMPLE_MESSAGE, lineAt } from "../features/landing/example-lines";

const straight = (text: string) => text.replaceAll("’", "'").replaceAll(/[\u00a0\u202f]/g, " ");

describe("what Rosa hears for each answer", () => {
  const now = new Date("2026-12-25T16:32:00Z");
  const saturday = "2026-12-26T15:00:00Z";

  it.each(["accept", "call_back", "decline"] as const)("matches the product's own words for %s", (kind) => {
    for (const [lang, shown] of [["es", ANSWER_LINES[kind].spanish], ["en", ANSWER_LINES[kind].english]] as const) {
      const said = CALLBACK_LINES[lang].plan[kind]("Dana", spokenTime(saturday, lang, "America/Chicago", now));
      expect(straight(shown)).toBe(straight(tidyEnds(said)));
    }
  });
});

describe("the page's pictures", () => {
  it.each(["kitchen-1920.webp", "kitchen-3840.webp", "kitchen-tall-900.webp", "kitchen-tall-1620.webp", "example-call.mp3"])("has %s", (name) => {
    expect(existsSync(path.join(import.meta.dirname, "../public/landing", name))).toBe(true);
  });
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
