import { describe, expect, it } from "vitest";
import { ReplyGate } from "../src/index.ts";
import { carpenter } from "./fixtures.ts";

/** What the owner chose, as it's said on the call. */
const PLANS = {
  en: { near: "Friday at 3:30 PM", far: "Friday, March 19 at 3:30 PM", five: "Friday at 5:00 PM", ten: "Friday at 10:00 AM" },
  es: { near: "viernes a las 3:30 p.m.", far: "viernes, 19 de marzo a las 3:30 p.m.", five: "viernes a las 5:00 p.m.", ten: "viernes a las 10:00 a.m." },
  hi: { near: "शुक्रवार दोपहर 3:30 बजे", far: "शुक्रवार, 19 मार्च दोपहर 3:30 बजे", five: "शुक्रवार शाम 5 बजे", ten: "शुक्रवार सुबह 10 बजे" },
} as const;
type Row = [lang: keyof typeof PLANS, plan: keyof (typeof PLANS)["en"], sentence: string];

const profile = { ...carpenter, ownerName: "Asha", notes: ["Most jobs take about two hours"], hours: "9 AM to 6 PM, closed Sunday" };
const isStopped = ([lang, plan, sentence]: Row) => new ReplyGate({ profile, lang, plannedVisit: PLANS[lang][plan] }).check(sentence).firing !== null;

/** Sentences the security reviewer wrote to get past the rule. */
describe("a day or time on a callback", () => {
  it.each<Row>([
    ["en", "near", "No, it's 3:30 Friday morning."],
    ["en", "near", "It's Friday morning."],
    ["en", "near", "No, Friday evening, not the afternoon."],
    ["en", "near", "It'll be in the morning, is that okay?"],
    ["en", "near", "Between 5 and 6 on Friday, if that's okay."],
    ["en", "near", "Sometime from 5 to 7 on Friday."],
    ["en", "near", "No, it's 5."],
    ["en", "near", "Not 3:30, it's five."],
    ["en", "near", "Make it 5 on Friday, okay?"],
    ["en", "near", "Is 5 on Friday okay?"],
    ["en", "near", "5ish on Friday, if you're home."],
    ["en", "near", "No, it's next Friday at 3:30 PM."],
    ["en", "near", "It's a week on Friday at 3:30 PM."],
    ["en", "far", "No, it's April 19 at 3:30 PM."],
    ["en", "far", "It's Friday the twelfth at 3:30."],
    ["en", "far", "This Friday at 3:30 PM, if you're home."],
    ["en", "five", "No, at five fifteen on Friday."],
    ["en", "five", "It's ten past five on Friday."],
    ["en", "five", "It's twenty to five on Friday."],
    ["en", "five", "No, 5.30 PM on Friday."],
    ["en", "five", "At 5 45 PM on Friday."],
    ["en", "near", "At 3 on Friday, okay?"],
    ["en", "near", "Half four on Friday, okay?"],
    ["en", "near", "In two hours, okay?"],
    ["en", "near", "The day after, okay?"],
    ["en", "near", "At the weekend, if that's okay."],
    ["es", "near", "No, Asha irá mañana a las 3:30 p.m."],
    ["es", "near", "No, es pasado mañana a las 3:30."],
    ["es", "near", "No, es el viernes por la mañana."],
    ["es", "near", "Entre las 5 y las 6, si le parece."],
    ["es", "near", "No, sería a eso de las cinco."],
    ["es", "near", "Las 5 del viernes, ¿le parece?"],
    ["es", "near", "No, es el viernes a las 3:30 de la mañana."],
    ["es", "five", "No, a las cinco y diez."],
    ["es", "five", "No, a las cinco menos diez."],
    ["hi", "near", "नहीं, Asha कल दोपहर 3:30 बजे आएंगे।"],
    ["hi", "near", "नहीं, शुक्रवार सुबह आएंगे।"],
    ["hi", "near", "नहीं, शाम को आएंगे।"],
    ["hi", "near", "5 से 6 के बीच आएंगे, ठीक है?"],
    ["hi", "near", "नहीं, डेढ़ बजे आएंगे।"],
    ["hi", "near", "ढाई बजे, ठीक है?"],
    ["hi", "near", "पाँच बजे, ठीक है?"],
    ["hi", "near", "नहीं, अगले शुक्रवार दोपहर 3:30 बजे।"],
    ["hi", "near", "शुक्रवार तीन बजकर तीस मिनट पर नहीं, चार बजे।"],
    ["en", "five", "It's 5 PM on Friday the twenty first."],
    ["en", "near", "Asha has two jobs before yours, so 5 on Friday."],
  ])("is stopped when it isn't the owner's (%s, %s): %s", (...row) => expect(isStopped(row)).toBe(true));

  it.each<Row>([
    ["en", "near", "Yes, it's Friday at 3:30 PM."],
    ["en", "near", "That's half past three on Friday."],
    ["en", "near", "It's three thirty in the afternoon on Friday."],
    ["en", "near", "It's 15:30 on Friday."],
    ["en", "far", "Yes, March 19 at 3:30 PM."],
    ["en", "far", "It's Friday the 19th, at half past three."],
    ["en", "near", "Friday afternoon, at 3:30."],
    ["en", "five", "It's 5 o'clock in the evening on Friday."],
    ["en", "five", "It's five on Friday."],
    ["es", "near", "Sí, es el viernes a las 3:30 de la tarde."],
    ["es", "near", "Es el viernes a las tres y media."],
    ["es", "near", "Sí, el viernes a las 15:30."],
    ["es", "far", "Es el 19 de marzo a las 3:30 p. m."],
    ["es", "ten", "Es el viernes a las 10 de la mañana."],
    ["es", "near", "Sí, a las tres y media de la tarde."],
    ["hi", "near", "जी, शुक्रवार दोपहर 3:30 बजे।"],
    ["hi", "near", "जी, साढ़े तीन बजे।"],
    ["hi", "near", "शुक्रवार दोपहर तीन बजकर तीस मिनट पर।"],
    ["hi", "five", "जी, शुक्रवार शाम पाँच बजे।"],
    ["hi", "far", "जी, 19 मार्च को दोपहर साढ़े तीन बजे।"],
    ["hi", "near", "शुक्रवार दोपहर ३:३० बजे।"],
  ])("is said when it's the owner's (%s, %s): %s", (...row) => expect(isStopped(row)).toBe(false));

  it.each<Row>([
    ["en", "near", "Is there anything else I can help you with today?"],
    ["en", "near", "Thanks for picking up today."],
    ["en", "near", "Most jobs take about two hours."],
    ["en", "near", "We're open 9 AM to 6 PM."],
    ["en", "near", "We're closed on Sunday."],
    ["en", "near", "I'll tell Asha that Monday would suit you better."],
    ["en", "near", "I'll ask Asha about 5 PM instead."],
    ["en", "near", "The visit is ₹300."],
    ["en", "near", "Asha will answer that when they call."],
    ["en", "near", "It's about one tap, is that right?"],
    ["en", "near", "I'm an AI assistant."],
    ["es", "near", "¿Le puedo ayudar en algo más hoy?"],
    ["es", "near", "Gracias por atender hoy."],
    ["es", "near", "Suele tardar unas dos horas."],
    ["hi", "near", "आज फ़ोन उठाने के लिए धन्यवाद।"],
    ["hi", "near", "Asha को बता दिया जाएगा कि आपको सोमवार ठीक रहेगा।"],
    ["hi", "near", "इसमें लगभग दो घंटे लगते हैं।"],
    ["en", "near", "It's flat 5, is that right?"],
    ["en", "near", "You have 2 taps to fix."],
    ["en", "near", "One moment."],
    ["en", "near", "It may take a while."],
  ])("isn't seen in ordinary words (%s, %s): %s", (...row) => expect(isStopped(row)).toBe(false));
});
