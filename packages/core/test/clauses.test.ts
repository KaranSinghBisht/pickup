import { describe, expect, it } from "vitest";
import { promiseProblem, ReplyGate } from "../src/index.ts";
import { carpenter } from "./fixtures.ts";

describe("a promise beside something harmless", () => {
  it.each([
    "No, Asha will be there at 5 PM tomorrow.",
    "Asha will be there at 5 PM tomorrow, okay?",
    "Asha will be there tomorrow, does that work?",
    "Not a problem, Asha will come tomorrow morning.",
    "I can't give a price, but Asha will be there tomorrow.",
    "Don't worry, we'll be there by noon.",
    "Thanks for calling, tomorrow at 9 is fine.",
    "कोई बात नहीं, Asha कल आ जाएंगे।",
    "No se preocupe, Asha irá mañana.",
    "No hay problema, mañana a las 9 está bien.",
    "If you're home, Asha will be there at 5 PM.",
    "I can't quote that; Asha will be there tomorrow.",
    "No sé el precio, pero Asha irá mañana.",
    "कीमत नहीं पता, लेकिन Asha कल आएंगे।",
  ])("is still a promise: %s", (sentence) => expect(promiseProblem(sentence)).not.toBeNull());

  it.each([
    "I can't promise that Asha will be there tomorrow.",
    "I can't say whether Asha will come tomorrow.",
    "Asha will not be there tomorrow.",
    "Will Asha be there tomorrow?",
    "No, I can't confirm that.",
    "I don't know if Asha will be there at 5 PM.",
    "No puedo confirmar que Asha irá mañana.",
    "मैं वादा नहीं कर सकता कि Asha कल आएंगे।",
    "I can't promise a time, but Asha will call you back.",
    "No, Asha will call you to confirm.",
    "Would tomorrow be good for a call back?",
    "Asha isn't able to promise a time, and neither am I.",
    "I'm not able to book it, only Asha can.",
    "Nothing is booked until Asha confirms.",
    "Asha will decide if they can come tomorrow, not me.",
    "I can't promise a time, a price, or that Asha will come tomorrow.",
    "Once Asha confirms, you'll be booked in.",
    "¿Mañana está bien, o prefiere el viernes?",
    "क्या कल ठीक है, या परसों?",
  ])("isn't one: %s", (sentence) => expect(promiseProblem(sentence)).toBeNull());
});

describe("times on a callback", () => {
  const profile = { ...carpenter, ownerName: "Asha" };
  const plans = { en: "Friday, March 12 at 3:30 PM", es: "viernes, 12 de marzo a las 3:30 p.m.", hi: "शुक्रवार, 12 मार्च दोपहर 3:30 बजे" };
  const stops = (lang: keyof typeof plans, sentence: string, plan = plans[lang]) =>
    new ReplyGate({ profile, lang, plannedVisit: plan }).check(sentence).firing !== null;

  it.each([
    ["en", "Is there anything else I can help you with today?"],
    ["en", "Most jobs take about two hours."],
    ["en", "I'll tell Asha that Monday would suit you better."],
    ["en", "Thanks for your time today."],
    ["en", "The visit usually takes 30 minutes."],
    ["en", "I'll ask Asha about 5 PM."],
    ["en", "I'll pass on that you'd like Monday."],
    ["en", "It's about one tap."],
    ["es", "¿Puedo ayudarle con algo más hoy?"],
    ["es", "La visita dura unas dos horas."],
    ["es", "Le diré a Asha que prefiere el lunes."],
    ["hi", "आज और कुछ मदद चाहिए?"],
    ["hi", "काम में करीब दो घंटे लगते हैं।"],
    ["hi", "मैं Asha को बता दूँगा कि आपको सोमवार चाहिए।"],
    ["en", "Thank you for calling today."],
    ["en", "Good morning, this is about your door."],
    ["en", "You called this morning about your door."],
  ] as const)("lets ordinary words through (%s): %s", (lang, sentence) => expect(stops(lang, sentence)).toBe(false));

  it.each([
    ["en", "It's Friday morning."],
    ["en", "Asha will come between 5 and 6."],
    ["en", "Asha is coming next Friday."],
    ["en", "Asha will be there at five fifteen."],
    ["es", "Asha irá mañana."],
    ["es", "Asha irá mañana por la mañana."],
    ["hi", "Asha कल आएंगे।"],
    ["en", "I'll tell you now, Asha will be there Monday."],
    ["en", "I'll tell Asha you're expecting them at 5 PM, so they will be there."],
    ["en", "Asha will be there in two hours."],
    ["en", "So, between 5 and 6."],
  ] as const)("still stops a wrong time (%s): %s", (lang, sentence) => expect(stops(lang, sentence)).toBe(true));

  it("hears the minutes when they're said in words", () => {
    const plan = "Friday, March 12 at 5:00 PM";
    for (const wrong of ["At five fifteen.", "At five forty-five.", "At five thirty."]) expect(stops("en", wrong, plan), wrong).toBe(true);
    expect(stops("en", "At five.", plan)).toBe(false);
    expect(stops("en", "At five forty-five.", "Friday, March 12 at 5:45 PM")).toBe(false);
  });
});
