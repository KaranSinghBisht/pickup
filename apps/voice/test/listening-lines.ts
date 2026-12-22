import type { LanguageCode } from "@pickup/core";
import { LINES, type Slot } from "../src/brain/script/lines.js";

const asked = (lang: LanguageCode): Record<Slot, string> => ({
  job: LINES[lang].ask.job("Dana"),
  area: LINES[lang].ask.area("Dana"),
  urgency: LINES[lang].ask.urgency("Dana"),
  name: LINES[lang].ask.name("Dana"),
  callbackTime: LINES[lang].ask.callbackTime("Dana"),
});

/** The script's own questions, so these tests follow any change of wording. */
export const ASK_TEST_LINES: Record<LanguageCode, Record<Slot, string>> = { en: asked("en"), hi: asked("hi"), es: asked("es") };
