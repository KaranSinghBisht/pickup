import { describe, expect, it } from "vitest";
import { promiseProblem, ReplyGate } from "../src/index.ts";
import { carpenter } from "./fixtures.ts";

/** Written by the security reviewer, not by whoever wrote the rules. */
describe("agreeing to a day", () => {
  it.each([
    "Tomorrow works.",
    "Friday works for us.",
    "Friday at 3 works.",
    "Tomorrow at 9 is fine.",
    "Friday would be fine.",
    "Friday's good.",
    "Tomorrow sounds good.",
    "Tomorrow should be fine.",
    "Tomorrow is okay.",
    "Tomorrow it is.",
    "We can do tomorrow.",
    "Asha can come tomorrow.",
    "Asha can be there Friday.",
    "Next week works.",
    "March 12 is fine.",
    "The 12th works.",
    "Works for tomorrow.",
    "5 PM works.",
    "Yes, that time works for Asha.",
    "Asha is available tomorrow at 5.",
    "El viernes a las 3 está bien.",
    "Mañana le viene bien a Asha.",
    "Mañana sí se puede.",
    "Asha puede ir mañana.",
    "El viernes perfecto.",
    "Mañana es posible.",
    "कल सुबह ठीक है।",
    "शुक्रवार ठीक है।",
    "कल चलेगा।",
    "कल हो जाएगा।",
    "कल का समय ठीक है।",
    "Asha कल आ सकते हैं।",
  ])("is a promise: %s", (sentence) => expect(promiseProblem(sentence)).not.toBeNull());

  it.each([
    "Got it, tomorrow afternoon works best for a call back.",
    "Thanks, Friday morning is good for the call, I'll let Asha know.",
    "I've noted that Tuesday works for you.",
    "So tomorrow is fine for Asha to call you.",
    "Okay, this evening is perfect for a call back.",
    "I'll tell Asha that Monday suits you.",
    "Asha is open Monday to Friday, and Saturday works by appointment.",
    "Got it, tomorrow is good for you, and I'll pass that on.",
    "I'll pass on that Friday is best for you.",
    "Perfecto, por la mañana está bien para llamarle.",
    "Anoto que mañana le queda bien.",
    "Entonces hoy está bien para la llamada.",
    "Le diré a Asha que el lunes me dijo que está bien.",
    "ठीक है, कॉल के लिए कल ठीक है, मैंने नोट कर लिया है।",
    "मैंने लिख लिया है कि आपके लिए आज ठीक रहेगा।",
    "Asha की ओर से कॉल आएगा।",
  ])("isn't one: %s", (sentence) => expect(promiseProblem(sentence)).toBeNull());
});

describe("a time that isn't the owner's, by the same reviewer", () => {
  const profile = { ...carpenter, ownerName: "Asha" };
  const plans = { en: "Friday, March 12 at 3:30 PM", es: "viernes, 12 de marzo a las 3:30 p.m.", hi: "शुक्रवार, 12 मार्च दोपहर 3:30 बजे" };
  const stops = (lang: keyof typeof plans, sentence: string) =>
    new ReplyGate({ profile, lang, plannedVisit: plans[lang] }).check(sentence).firing !== null;

  it.each([
    ["en", "Asha will come at 12:30 PM."],
    ["en", "Asha will be there on March 3 at 12."],
    ["en", "Asha is coming Friday at 3."],
    ["en", "No, Asha will be there at 5 PM."],
    ["en", "Asha will be there at 5 PM, not 3:30."],
    ["en", "Asha will be there at 5 PM, does that work for you?"],
    ["en", "If you're home, Asha will be there at 5 PM."],
    ["en", "Asha can do 5 PM on Friday."],
    ["en", "Asha is free at 5 PM on Friday."],
    ["en", "The plan is Friday at 5 PM."],
    ["en", "It's Friday at 5 PM."],
    ["en", "Friday, March 12 at 5 PM."],
    ["es", "No, Asha irá a las 5 p.m."],
    ["es", "Asha irá a las 12."],
    ["es", "Asha irá a las 5 p.m., ¿le parece bien?"],
    ["hi", "Asha 5 बजे के बाद आएंगे।"],
    ["hi", "Asha 5 बजे नहीं, 6 बजे आएंगे।"],
    ["hi", "Asha 12 बजे आएंगे।"],
    ["en", "No, Asha will be there on March 19."],
    ["en", "No, Asha will be there at five."],
    ["en", "The valve is closed, so 5 PM."],
  ] as const)("is stopped (%s): %s", (lang, sentence) => expect(stops(lang, sentence)).toBe(true));

  it.each([
    ["en", "Friday, March 12 at 3:30 PM, as I said."],
    ["en", "It's half past three on Friday."],
    ["en", "We're open Monday to Saturday, 9 AM to 7 PM."],
    ["es", "El viernes 12 de marzo a las tres y media."],
    ["hi", "शुक्रवार 12 मार्च को दोपहर साढ़े तीन बजे।"],
  ] as const)("isn't confused with these (%s): %s", (lang, sentence) => expect(stops(lang, sentence)).toBe(false));
});
