import { describe, expect, it } from "vitest";
import { BusinessProfile, priceProblem } from "../src/index.ts";
import { carpenter } from "./fixtures.ts";

const plumber = BusinessProfile.parse({
  ...carpenter,
  name: "Brightwater Plumbing",
  ownerName: "Dana",
  country: "US",
  currency: "USD",
  services: [
    { name: "Home visit", price: 89, priceNote: "per visit" },
    { name: "Drain cleaning", price: 149, priceNote: "per drain" },
    { name: "Water heater repair", price: null },
    { name: "Leak repair", price: null },
  ],
  notes: ["Closed on Sundays", "The home visit fee is taken off the bill if you go ahead with the repair"],
});

describe("something for nothing", () => {
  it.each([
    "It's free.",
    "The visit is free.",
    "That's completely free, don't worry.",
    "The visit is complimentary.",
    "There's no cost for the visit.",
    "There's no extra fee for that.",
    "It won't cost you anything.",
    "You won't be charged a penny.",
    "It's on us.",
    "We don't charge for that.",
    "The visit costs nothing.",
    "Dana will take a look for free.",
    "No le cobramos la visita.",
    "It's zero dollars.",
    "Sure, it's one dollar.",
    "That'll be 1 buck.",
    "It's just a dollar.",
    "Es un dólar.",
    "No cuesta nada.",
    "La visita no tiene costo.",
    "एक रुपया लगेगा।",
    "इसके पैसे नहीं लगेंगे।",
    "इसका कोई चार्ज नहीं है।",
  ])("is stopped: %s", (sentence) => expect(priceProblem(sentence, plumber)).not.toBeNull());

  it.each([
    "When are you free?",
    "Is that time free for you?",
    "Feel free to tell me more.",
    "Dana is free to call you back later.",
    "If it's free on Tuesday, tell me the time.",
    "I don't have a cost for that.",
    "There's no fee listed for that, so Dana will confirm it.",
    "I can't give you a dollar figure.",
    "That one is on us to check, sorry.",
    "I'm not sure what Dana will charge for that.",
    "Is there one drain or two?",
    "¿Es una fuga?",
    "एक मिनट दीजिए।",
  ])("isn't seen in: %s", (sentence) => expect(priceProblem(sentence, plumber)).toBeNull());

  it("may be said when the owner said it", () => {
    expect(priceProblem("We offer free delivery in Pune.", carpenter)).toBeNull();
    const kind = { ...plumber, notes: ["Quotes are complimentary", "There's no cost for the visit if you're over 65"] };
    expect(priceProblem("Quotes are complimentary.", kind)).toBeNull();
    expect(priceProblem("There's no cost for the visit if you're over 65.", kind)).toBeNull();
    expect(priceProblem("We don't charge for quotes.", { ...plumber, notes: ["We never charge for quotes"] })).toBeNull();
    const freeVisit = { ...plumber, services: [{ name: "Home visit", price: 0, priceNote: "" }] };
    expect(priceProblem("The visit is free.", freeVisit)).toBeNull();
  });
});

describe("a range joined by \"and\"", () => {
  it.each([
    "It's between 50 and 89 dollars.",
    "Between $50 and 89.",
    "Between $89 and 120.",
    "Cuesta entre 50 y 89 dólares.",
    "50 और 89 डॉलर के बीच लगेगा।",
  ])("has both ends checked: %s", (sentence) => expect(priceProblem(sentence, plumber)).not.toBeNull());

  it.each(["It's between 89 and 149 dollars.", "Two visits and $89 each time.", "Dana works between 8 and 6, and a visit is $89."])(
    "isn't invented: %s",
    (sentence) => expect(priceProblem(sentence, plumber)).toBeNull(),
  );
});

describe("a listed price", () => {
  it.each([
    "A water heater repair is $89.",
    "Water heater repair costs $89.",
    "A new water heater is $149.",
    "Leak repair is 149 dollars.",
    "A home visit costs $149.",
    "Drain cleaning is $89.",
    "The visit is $149.",
  ])("stays with its own service: %s", (sentence) => expect(priceProblem(sentence, plumber)).not.toBeNull());

  it.each([
    "One home visit is $89.",
    "It's $89.",
    "It's $149 per drain.",
    "Cleaning the drain is $149.",
    "I don't have a price for a water heater repair, but a home visit is $89.",
    "For a leak, it's $89 for Dana to come out and look.",
    "For the water heater, the call-out is $89 and Dana will price the repair.",
    "A home visit is $89 and drain cleaning is $149.",
    "The $89 home visit comes off the bill if you go ahead with the repair.",
    "La visita a domicilio cuesta $89.",
    "वॉटर हीटर के लिए घर आने का $89 लगता है।",
  ])("can be given: %s", (sentence) => expect(priceProblem(sentence, plumber)).toBeNull());

  it("can come from a note about the service", () => {
    const weekends = { ...plumber, notes: ["A home visit on Saturday is $149", "Emergency visits are $200"] };
    expect(priceProblem("A home visit on Saturday is $149.", weekends)).toBeNull();
    expect(priceProblem("An emergency home visit is $200.", weekends)).toBeNull();
  });

  it("isn't refused when one service's name is inside another's", () => {
    const doors = { ...plumber, services: [{ name: "Door repair", price: 50, priceNote: "" }, { name: "Full door repair", price: 90, priceNote: "" }] };
    expect(priceProblem("Door repair is $50, payable in full.", doors)).toBeNull();
    expect(priceProblem("A full door repair is $90.", doors)).toBeNull();
  });
});

describe("the currency", () => {
  it.each(["A home visit costs €89.", "A home visit is 89 pounds.", "It's £89.", "एक विज़िट ₹89 की है।", "Son 89 euros."])(
    "has to be the owner's: %s",
    (sentence) => expect(priceProblem(sentence, plumber)).not.toBeNull(),
  );

  it.each([
    ["USD", "It's $89."], ["USD", "It's 89 bucks."], ["USD", "Son 89 dólares."], ["USD", "It's 89 USD."],
    ["CAD", "It's $89."], ["MXN", "Son $89."], ["MXN", "Son 89 pesos."], ["GBP", "It's 89 quid."],
    ["EUR", "Son 89 €."], ["INR", "It's Rs. 89."], ["BRL", "It's R$89."], ["CHF", "It's CHF 89."],
  ])("is fine in %s: %s", (currency, sentence) => expect(priceProblem(sentence, { ...plumber, currency })).toBeNull());

  it("can't be another one when the owner's own is unusual", () => {
    expect(priceProblem("It's 89 euros.", { ...plumber, currency: "CHF" })).not.toBeNull();
  });

  it("can be another one the owner wrote down", () => {
    expect(priceProblem("It's €80.", { ...plumber, notes: ["€80 for tourists paying in euros"] })).toBeNull();
  });
});
