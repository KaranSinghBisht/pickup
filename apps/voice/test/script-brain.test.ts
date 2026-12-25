import type { Turn } from "@pickup/core";
import { describe, expect, it } from "vitest";
import { readAnswer } from "../src/brain/script/callback.js";
import { draftFromSentence } from "../src/brain/script/draft.js";
import { readIntake } from "../src/brain/script/intake.js";
import { detectByText } from "../src/call/language.js";

const turn = (who: Turn["who"], text: string, source: Turn["source"] = who === "caller" ? "caller" : "script"): Turn => ({
  id: text, who, text, lang: "en", at: "2026-12-22T00:00:00Z", source, interrupted: false, translated: null,
});

describe("drafting from the setup page's own examples", () => {
  it("English", () => {
    const { profile } = draftFromSentence("I'm Dana, a plumber in Austin. $95 a visit, closed Sundays.");
    expect(profile).toMatchObject({
      name: "Austin Plumbing", ownerName: "Dana", trade: "Plumber", area: "Austin", country: "US", currency: "USD",
      ownerLanguage: "en", hours: "Closed on Sundays", notes: [],
    });
    expect(profile.services).toEqual([{ name: "Visit", price: 95, priceNote: "per visit" }]);
  });

  it("Hindi", () => {
    const { profile, assumptions } = draftFromSentence("मैं रमेश हूँ, पुणे में बढ़ई। विज़िट के ₹300, रविवार बंद।");
    expect(profile).toMatchObject({
      name: "पुणे फ़र्नीचर", ownerName: "रमेश", trade: "कारपेंटर", area: "पुणे", country: "IN", currency: "INR",
      ownerLanguage: "hi", hours: "रविवार को बंद", notes: [],
    });
    expect(profile.services).toEqual([{ name: "विज़िट", price: 300, priceNote: "" }]);
    expect(assumptions.join(" ")).not.toContain("आपका नाम");
  });

  it("Spanish", () => {
    const { profile } = draftFromSentence("Soy Lucía, tengo una peluquería en San Antonio. Corte $25.");
    expect(profile).toMatchObject({
      name: "Peluquería San Antonio", ownerName: "Lucía", trade: "Peluquería", country: "US", ownerLanguage: "es", hours: "",
    });
    expect(profile.services).toEqual([{ name: "Corte", price: 25, priceNote: "" }]);
  });
});

describe("draftFromSentence", () => {
  it("keeps the names the owner gave", () => {
    const { profile, assumptions } = draftFromSentence(
      "I'm Maria and I run a salon in Austin called Bella Hair, open 9 to 6 pm, no Sundays, $40 for a haircut",
    );
    expect(profile).toMatchObject({ name: "Bella Hair", ownerName: "Maria", hours: "9 to 6 pm, closed on Sundays" });
    expect(profile.services).toEqual([{ name: "Haircut", price: 40, priceNote: "" }]);
    expect(assumptions.join(" ")).not.toContain("business name");
  });

  it.each([
    ["I'm a barber. Haircuts are $40 and beard trims $15.", [["Haircuts", 40, ""], ["Beard trims", 15, ""]]],
    ["I'm a tutor in Boston, maths lessons $50 an hour", [["Maths lessons", 50, "per hour"]]],
    ["Carpenter in Pune, Rs. 1,500 per door", [["Door", 1500, "per door"]]],
    ["मैं सैलून चलाती हूँ, कटिंग २०० रुपये", [["कटिंग", 200, ""]]],
    ["Soy plomera, cobro 500 pesos por visita", [["Visita", 500, "por visita"]]],
  ])("names prices with the owner's words: %s", (sentence, expected) => {
    const { services } = draftFromSentence(sentence).profile;
    expect(services.map(({ name, price, priceNote }) => [name, price, priceNote])).toEqual(expected);
  });

  it.each([
    ["I'm a plumber in Austin and I charge $80", "Service", "not what it's for"],
    ["I'm a tutor in Boston, $50 an hour", "Service", "not what it's for"],
    ["Soy plomero en Guadalajara, cobro $500", "Servicio", "no dijo de qué es"],
  ])("never guesses what a price is for: %s", (sentence, name, note) => {
    const { profile, assumptions } = draftFromSentence(sentence);
    expect(profile.services.map((service) => service.name)).toEqual([name]);
    expect(assumptions.join(" ")).toContain(note);
  });

  it("doesn't take a trade for a name", () => {
    expect(draftFromSentence("मैं बढ़ई हूँ, पुणे में").profile.ownerName).toBe("ऑफ़िस");
    expect(draftFromSentence("Soy plomera en Guadalajara").profile.ownerName).toBe("la oficina");
  });

  it("invents no price and says so", () => {
    const { profile, assumptions } = draftFromSentence("I fix washing machines around town");
    expect(profile.services).toEqual([]);
    expect(assumptions).toContain("You didn't give any prices, so the line tells callers you'll confirm them.");
  });
});

describe("readIntake", () => {
  it("doesn't take a question for an answer", () => {
    const intake = readIntake([
      turn("caller", "My kitchen sink is leaking"),
      turn("agent", "Got it. Where is the job?"),
      turn("caller", "How much is a visit?"),
    ]);
    expect(intake.answers).toEqual({ job: "My kitchen sink is leaking" });
    expect(intake.next).toBe("area");
  });

  it("doesn't take a reply to a safety message for an answer", () => {
    const intake = readIntake([
      turn("caller", "I smell gas in the kitchen"),
      turn("agent", "Please get everyone outside now.", "rule"),
      turn("caller", "Okay we are outside now"),
    ]);
    expect(intake.answers.area).toBeUndefined();
    expect(intake.next).toBe("area");
  });

  it.each(["So am I booked in or not?", "Can we speak in Hindi?", "Do you also do windows?"])("doesn't file %s as the address", (words) => {
    const intake = readIntake([turn("caller", "Fix my door"), turn("agent", "Where is the job?"), turn("caller", words)]);
    expect(intake).toMatchObject({ next: "area", tookLast: false });
    expect(intake.answers.area).toBeUndefined();
  });

  it("takes a question about the work as the job", () => {
    expect(readIntake([turn("caller", "Can you fix my tap?")]).answers.job).toBe("Can you fix my tap?");
  });

  it("stops asking for a detail after four tries", () => {
    const ask = turn("agent", "What's your name?");
    const dodge = turn("caller", "how much does it cost?");
    const intake = readIntake([
      turn("caller", "Fix my door"), turn("agent", "Where is the job?"), turn("caller", "Pune"),
      turn("agent", "How soon do you need it done?"), turn("caller", "today"),
      ask, dodge, ask, dodge, ask, dodge, ask, dodge,
    ]);
    expect(intake.next).toBe("callbackTime");
  });
});

describe("readAnswer", () => {
  it.each([
    ["Yes that works", "agreed"],
    ["No problem, see you then", "agreed"],
    ["हाँ ठीक है", "agreed"],
    ["Sí, perfecto", "agreed"],
    ["No, I can't do Tuesday", "cannot_make_it"],
    ["No, that's fine", "agreed"],
    ["Yes but can we do it later?", "cannot_make_it"],
    ["Yes, but later please", "cannot_make_it"],
    ["नहीं, दूसरे दिन", "cannot_make_it"],
    ["No puedo ese día", "cannot_make_it"],
    ["Hmm", "unclear"],
    ["I'm not sure.", "unclear"],
    ["I'm not sure that works", "unclear"],
    ["Maybe, let me check", "unclear"],
    ["I don't know yet", "unclear"],
    ["Okay, hold on", "unclear"],
    ["Good morning", "unclear"],
    ["No estoy seguro", "unclear"],
    ["शायद, देखना पड़ेगा", "unclear"],
    ["That time is not good for me.", "cannot_make_it"],
    ["That isn't great", "cannot_make_it"],
    ["That wouldn't work", "cannot_make_it"],
    ["It's a bad time", "cannot_make_it"],
    ["That's too early", "cannot_make_it"],
    ["I'm not sure, but Tuesday won't work", "cannot_make_it"],
    ["No me viene bien", "cannot_make_it"],
    ["यह समय ठीक नहीं है", "cannot_make_it"],
    ["Sorry, I didn't hear that", "unclear"],
    ["No entiendo", "unclear"],
    ["समझ नहीं आया", "unclear"],
    ["I'd rather Friday", "cannot_make_it"],
    ["No, that works", "agreed"],
    ["Yes, I'll wait", "agreed"],
    ["I can't wait, yes", "agreed"],
    ["Sure, why not", "agreed"],
    ["I don't mind, that's fine", "agreed"],
    ["Good morning, yes that's fine", "agreed"],
    ["Yes, I'm sure", "agreed"],
  ])("%s -> %s", (words, outcome) => expect(readAnswer("accept", words).outcome).toBe(outcome));

  it("notices a question", () => {
    expect(readAnswer("accept", "How much will it cost?")).toEqual({ outcome: "unclear", isQuestion: true });
  });

  it.each(["ठीक-ठीक कितने बजे?", "ठीक कितने बजे आएंगे", "जी, कितना खर्चा होगा?", "Sure, what time is that", "Okay, how much will it cost?", "Bien, ¿y cuánto cuesta?"])(
    "doesn't take a question that starts like a yes as one: %s",
    (words) => expect(readAnswer("accept", words)).toEqual({ outcome: "unclear", isQuestion: true }),
  );

  it.each(["Yes, that works. Okay?", "Yes, confirmed", "जी हाँ, चलेगा", "Sí, perfecto"])("still takes a yes: %s", (words) => {
    expect(readAnswer("accept", words)).toEqual({ outcome: "agreed", isQuestion: false });
  });
});

describe("detectByText", () => {
  it.each([
    ["My sink is broken", "en"],
    ["Necesito arreglar una puerta", "es"],
    ["दरवाज़ा ठीक करवाना है", "hi"],
    ["mera darwaza kharab hai", "hi"],
    ["Hola", "es"],
    ["Maria", null],
    ["78704", null],
  ])("%s -> %s", (text, lang) => expect(detectByText(text)).toBe(lang));
});
