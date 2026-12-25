import { describe, expect, it } from "vitest";
import { asksPrice, BusinessProfile, priceProblem, ReplyGate } from "../src/index.ts";
import { carpenter } from "./fixtures.ts";

const dana = BusinessProfile.parse({
  ...carpenter,
  name: "Austin Plumbing", ownerName: "Dana", trade: "Plumber", area: "Austin", country: "US", timezone: "America/Chicago", currency: "USD",
  services: [{ name: "Home visit", price: 95, priceNote: "per visit" }], hours: "Mon to Sat, 9 AM to 7 PM", notes: [], ownerLanguage: "en",
});

describe("prices with no currency", () => {
  it.each([
    "It'll be around four hundred.",
    "That would run you about 400.",
    "Probably 400 or so for that.",
    "The price is around 400.",
    "Usually somewhere between 200 and 300.",
    "You're looking at a couple hundred.",
    "That comes to 1,200.",
    "Roughly a hundred and fifty.",
    "It might set you back two thousand.",
    "Serían unos cuatrocientos.",
    "Le saldría en 400 más o menos.",
    "Como 350, más o menos.",
    "करीब चार सौ लगेंगे।",
    "लगभग 400 लगेंगे।",
    "इसमें दो हज़ार तक लग सकते हैं।",
  ])("blocks on its own: %s", (sentence) => expect(priceProblem(sentence, dana)).not.toBeNull());

  it.each([
    "It'll be around 95.",
    "About 95 for the visit.",
    "The drive is about 30 minutes.",
    "That takes around twenty minutes.",
    "It usually takes about 30 to 45 minutes.",
    "Is it roughly a 40-gallon heater?",
    "Dana has over twenty years of experience.",
    "Is the leak around the hundred-gallon tank?",
    "Would around four thirty suit you?",
    "Is around 11 good for a call back?",
    "Would around eleven be good for a call back?",
    "Are you around 38th Street?",
    "I'm a hundred percent sure Dana will see it.",
    "Was the house built around 1990?",
    "Is it about 6 feet from the wall?",
    "¿Lleva unos treinta minutos goteando?",
    "¿Está como a 40 millas de Austin?",
    "क्या करीब बीस मिनट से टपक रहा है?",
  ])("leaves alone: %s", (sentence) => expect(priceProblem(sentence, dana)).toBeNull());
});

describe("after the caller asks what it costs", () => {
  it.each([
    "How much would that be?",
    "What do you charge for a water heater?",
    "Can you do it for 400?",
    "Ballpark, what am I looking at?",
    "¿Cuánto me saldría?",
    "¿Me lo deja en 300?",
    "कितने लगेंगे?",
    "इसका कितना लोगे?",
  ])("knows it was asked: %s", (words) => expect(asksPrice(words)).toBe(true));

  it.each(["My sink is leaking", "I'm at 1200 East 7th Street", "Around 4 today", "Hoy después de las cuatro", "मेरा नल टपक रहा है"])(
    "knows it wasn't: %s", (words) => expect(asksPrice(words)).toBe(false));

  it.each(["400.", "It'd be 400.", "Four hundred, usually.", "Sure, 400 works.", "Cuatrocientos.", "चार सौ।", "Say, two fifty."])(
    "blocks any amount: %s", (sentence) => expect(priceProblem(sentence, dana, { wasAsked: true })).not.toBeNull());

  it.each([
    "It's 95 for a visit.",
    "I have you at 1200 East 7th Street.",
    "Is that apartment 42?",
    "I have 512-555-0142 as your number.",
    "I have 512 555 0142 as your number.",
    "Tengo la calle 42, ¿correcto?",
    "We're open Monday to Saturday, 9 to 7.",
    "Dana usually calls back within 45 minutes.",
    "What time today suits you, around 4 or 5?",
    "Would four thirty suit you?",
  ])("still leaves alone: %s", (sentence) => expect(priceProblem(sentence, dana, { wasAsked: true })).toBeNull());

  it("reaches the gate, so the caller hears the owner will confirm it", () => {
    const gate = (wasAsked: boolean) => new ReplyGate({ profile: dana, lang: "en", plannedVisit: null, priceWasAsked: wasAsked });
    expect(gate(true).check("It'd be 400.").spoken).toBe("Dana will confirm the price with you directly.");
    expect(gate(false).check("It'd be 400.").spoken).toBe("Dana will confirm the price with you directly.");
    expect(gate(true).check("A visit is $95.").firing).toBeNull();
  });
});
