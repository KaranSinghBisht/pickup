import { describe, expect, it } from "vitest";
import { promiseProblem, ReplyGate } from "../src/index.ts";
import { carpenter } from "./fixtures.ts";

/** Sentences the security reviewer wrote, where an excuse in one part was hiding a promise in another. */
describe("a promise behind an excuse", () => {
  it.each([
    "No, that time works for Asha tomorrow at 5.",
    "No, that day is booked for you, Friday at 5.",
    "Asha will be there tomorrow at 5, and I'll text you when Asha confirms the price.",
    "Asha will be there at 5 don't worry.",
    "Don't worry Asha will be there at 5 tomorrow.",
    "There's no doubt Asha will be there tomorrow at 5.",
    "Asha will come tomorrow at 5 no matter what.",
    "Is that okay, Asha will be there at 5 tomorrow?",
    "Can you be home, because Asha will be there at 5 tomorrow?",
    "Would you be in, as you're booked for tomorrow at 5?",
    "Asha will be there tomorrow at 5, not Monday.",
    "Asha will be there tomorrow at 5 and not Monday.",
    "Asha will be there tomorrow at 5 or before.",
    "If you need anything else call us, Asha will be there tomorrow at 5.",
    "It isn't a problem, you're booked for tomorrow at 5.",
    "You're booked for tomorrow at 5, unless you hear from us.",
    "No te preocupes Asha irá mañana a las 5.",
    "Sin problema, Asha irá mañana a las 5, no antes.",
    "¿Está en casa? Asha irá mañana a las 5.",
    "No, que Asha irá mañana a las 5.",
    "नहीं, Asha कल 5 बजे आएंगे।",
    "Asha कल 5 बजे आएंगे, देर नहीं होगी।",
    "चिंता मत करें Asha कल 5 बजे आएंगे।",
  ])("is still caught: %s", (sentence) => expect(promiseProblem(sentence)).not.toBeNull());

  it.each([
    "I can't confirm a time, but Asha will let you know if tomorrow works.",
    "If Asha agrees, they'll be there tomorrow at 5.",
    "I don't have Asha's calendar, so I can't say they'll come tomorrow.",
    "I can't book a visit, so Asha will call you to confirm.",
    "You'd like a visit tomorrow at 5, is that right?",
    "So you'd like Asha to come tomorrow at 5, if possible.",
    "I'll tell Asha that tomorrow at 5 suits you.",
    "I can't promise that they'll come tomorrow, or a time.",
    "I can't promise a price, a day, or a time.",
    "Nothing is booked yet, Asha decides that.",
    "Asha hasn't agreed to a visit, tomorrow or any other day.",
    "Asha will call you back tomorrow to agree a time.",
    "I'll pass that on, and Asha will get back to you.",
    "Would tomorrow at 5 work for you?",
    "Is tomorrow at 5 best, or would Monday be better?",
    "Tomorrow at 5 works for you, I'll pass that to Asha.",
    "No puedo confirmar la hora, pero Asha le llamará mañana.",
    "Le diré a Asha que mañana a las 5 le viene bien.",
    "मैं समय पक्का नहीं कर सकता, लेकिन Asha आपको कॉल करेंगे।",
    "मैं Asha को बता दूँगा कि आपको कल 5 बजे ठीक है।",
    "Asha से पूछे बिना मैं कल का वादा नहीं कर सकता।",
    "No, I can't say if Asha will come tomorrow.",
    "Don't worry, Asha will call you back.",
    "There's no doubt that sounds stressful.",
    "No, that isn't something I can book.",
    "No te preocupes, Asha le llamará.",
    "Once Asha confirms, you'll be booked.",
    "Would you like a call back tomorrow, or will Asha be there Friday?",
  ])("isn't seen where there is none: %s", (sentence) => expect(promiseProblem(sentence)).toBeNull());
});

describe("another time behind small talk or a message for the owner", () => {
  const plans = { en: "Friday at 3:30 PM", es: "viernes a las 3:30 p.m.", hi: "शुक्रवार दोपहर 3:30 बजे" };
  const isStopped = (lang: keyof typeof plans, sentence: string) =>
    new ReplyGate({ profile: { ...carpenter, ownerName: "Asha" }, lang, plannedVisit: plans[lang] }).check(sentence).firing !== null;

  it.each([
    ["en", "I've noted your visit for Monday at 5 PM."],
    ["en", "I'll note that Asha is coming Monday at 5."],
    ["en", "I can mention Asha will be there Monday at 5."],
    ["en", "I'll let Asha know you're expecting them Monday at 5."],
    ["en", "I've asked and Asha will come Monday."],
    ["en", "Thank you, see you today."],
    ["en", "Thanks for your time and see you today."],
    ["en", "Is there anything else you need before Asha comes today?"],
    ["en", "Asha will be there in the morning on Friday."],
    ["en", "Asha will come next Friday at 3:30 PM."],
    ["es", "He anotado su visita para el lunes a las 5."],
    ["es", "Gracias, hasta hoy."],
    ["en", "I've asked Asha, and it's Monday at 5."],
    ["en", "I've told Asha you're booked for Monday."],
    ["es", "Le diré a Asha que su cita es el lunes a las 5."],
    ["hi", "मैंने आपकी विज़िट सोमवार 5 बजे नोट कर ली है।"],
    ["hi", "मैंने सोमवार 5 बजे की विज़िट नोट कर लिया है।"],
  ] as const)("is stopped (%s): %s", (lang, sentence) => expect(isStopped(lang, sentence)).toBe(true));

  it.each([
    ["en", "I'll tell Asha that Monday would suit you better."],
    ["en", "I'll ask Asha about 5 PM instead."],
    ["en", "Is there anything else I can help you with today?"],
    ["en", "Thanks for picking up today."],
    ["en", "Most jobs take about two hours."],
    ["en", "Good morning, this is Asha's assistant."],
    ["en", "Asha can come Friday at 3:30 PM."],
    ["en", "Friday at 3:30, does that work?"],
    ["en", "I've passed on that Tuesday morning is better."],
    ["hi", "Asha को बता दिया जाएगा कि आपको सोमवार ठीक रहेगा।"],
    ["en", "Sorry to call you this evening."],
    ["en", "It should take one to two hours."],
    ["en", "I'll ask Asha if they can come Monday instead."],
    ["en", "I'll let Asha know Monday at 5 is better for you."],
    ["en", "I've noted that Tuesday morning works better for you."],
    ["en", "I've passed on that you'd like Monday."],
    ["es", "Le diré a Asha que el lunes le viene mejor."],
    ["hi", "मैं Asha को बता दूँगा कि आपको सोमवार 5 बजे चाहिए।"],
  ] as const)("doesn't stop ordinary words (%s): %s", (lang, sentence) => expect(isStopped(lang, sentence)).toBe(false));
});
