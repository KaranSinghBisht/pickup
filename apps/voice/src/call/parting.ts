import { normalise } from "@pickup/core";

const PARTING =
  /^(?:(?:ok(?:ay)?|alright|great|perfect|cool|thanks?|thank you(?: so much| very much)?|bye(?:[- ]bye)?|goodbye|you too|have a (?:good|nice) (?:day|one)|ठीक है|अच्छा|धन्यवाद|शुक्रिया|नमस्ते|बाय|gracias|muchas gracias|adiós|vale|hasta luego|igualmente)[\s,.!।]*)+$/u;

/** Closing words such as "okay, thanks, bye" that need no answer once we've said goodbye. */
export const isParting = (words: string) => PARTING.test(normalise(words).trim());
