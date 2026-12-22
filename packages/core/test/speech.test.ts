import { describe, expect, it } from "vitest";
import { openingLines, SentenceBuffer, toLanguageCode } from "../src/index.js";
import { carpenter } from "./fixtures.js";

function feed(text: string): string[] {
  const buffer = new SentenceBuffer();
  const out = [...text].flatMap((character) => buffer.push(character));
  return [...out, ...buffer.flush()];
}

describe("SentenceBuffer", () => {
  it("releases whole sentences from single characters", () => {
    expect(feed("Sure. What's your name?")).toEqual(["Sure.", "What's your name?"]);
  });
  it("keeps abbreviations and decimals together", () => {
    expect(feed("It is Rs. 300 a visit. OK?")).toEqual(["It is Rs. 300 a visit.", "OK?"]);
    expect(feed("About 2.5 metres. Fine.")).toEqual(["About 2.5 metres.", "Fine."]);
  });
  it("splits Hindi on the danda", () => {
    expect(feed("ठीक है। आपका नाम?")).toEqual(["ठीक है।", "आपका नाम?"]);
  });
});

describe("openingLines", () => {
  it("opens in the first language and invites the others", () => {
    const lines = openingLines(carpenter);
    expect(lines.map((line) => line.lang)).toEqual(["en", "hi", "es"]);
    expect(lines[0]?.text).toContain("AI assistant");
  });
});

it("maps speech tags to supported languages", () => {
  expect(toLanguageCode("es-MX")).toBe("es");
  expect(toLanguageCode("fr-FR")).toBeNull();
});
