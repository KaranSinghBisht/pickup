import { describe, expect, it } from "vitest";
import { priceProblem, promiseProblem } from "../src/index.ts";
import { carpenter } from "./fixtures.ts";

/** The first Spanish line was said by Claude on a practice call. */
describe("a visit that's noted as if it were agreed", () => {
  it.each([
    "Perfecto, Rosa, anoté su visita para hoy después de las cuatro.",
    "He anotado su cita para el lunes.",
    "Ya hemos apuntado la visita para esta tarde.",
    "Su visita queda anotada para mañana.",
    "I've noted your visit for today after four.",
    "I've put your appointment down for Friday.",
    "I've written down your home visit for tomorrow.",
    "Your visit is noted for next Tuesday.",
    "मैंने आपकी विज़िट कल के लिए नोट कर ली है।",
    "कल सुबह की विज़िट नोट कर ली है।",
    "I've noted your visit for 5pm.",
    "Anoté su visita a las 5 de la tarde.",
  ])("is stopped: %s", (sentence) => expect(promiseProblem(sentence)).not.toBeNull());

  it.each([
    "Anoté que le gustaría una visita hoy después de las cuatro.",
    "He anotado su solicitud de visita para el lunes.",
    "Le paso su solicitud de visita para hoy después de las cuatro.",
    "Anoté su nombre y su dirección.",
    "I've noted that you'd like a visit today.",
    "I've noted your request for a visit on Monday.",
    "I've noted your visit request for Monday.",
    "I've noted the home visit price.",
    "मैंने नोट कर लिया है कि आपको कल विज़िट चाहिए।",
    "मैंने कल की विज़िट का अनुरोध नोट कर लिया है।",
    // The rest were found by the separate reviewer.
    "I've noted a visit today would suit you best.",
    "I've noted your preferred visit for Friday.",
    "I've noted a visit for 2 air conditioners.",
    "I've noted the visit at 12 Oak Lane.",
    "Su solicitud de visita queda anotada para mañana.",
    "आज विज़िट के लिए आपका पता नोट कर लिया है।",
    "कल सुबह विज़िट के लिए आपकी पसंद नोट कर ली है।",
  ])("doesn't stop a request: %s", (sentence) => expect(promiseProblem(sentence)).toBeNull());
});

describe("a discount that's left to the owner", () => {
  it.each([
    "Asha will confirm any price or discount when they call you back.",
    "Asha will confirm the price and any discount.",
    "Asha will confirm whether a discount is possible when they call.",
    "Asha le confirmará el precio o descuento.",
  ])("isn't an offer: %s", (sentence) => expect(priceProblem(sentence, carpenter)).toBeNull());

  it.each([
    "Asha will confirm your discount.",
    "Asha will let you know when your discount is available.",
    "Asha will confirm the 20% discount.",
    "Asha will confirm the price or discount, and it's 20% off.",
    "Asha will confirm any discount, but visits are free of charge.",
    // The rest were found by the separate reviewer.
    "Asha will confirm any discount of 20%.",
    "You'd get 20%, and Asha will confirm any discount.",
    "Asha will confirm the price and discount we agreed.",
    "Asha will confirm any price or discount, and you'll definitely get one.",
    "Asha le confirmará el precio y descuento del 20%.",
  ])("is still an offer: %s", (sentence) => expect(priceProblem(sentence, carpenter)).not.toBeNull());
});
