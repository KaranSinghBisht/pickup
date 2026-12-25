import { describe, expect, it } from "vitest";
import { promiseProblem, ReplyGate, SentenceBuffer } from "../src/index.ts";
import { carpenter } from "./fixtures.ts";

/** What a caller would hear from a whole reply, sentence by sentence. */
function heard(reply: string): string[] {
  const buffer = new SentenceBuffer();
  const gate = new ReplyGate({ profile: { ...carpenter, ownerName: "Dana" }, lang: "en", plannedVisit: null });
  // One letter at a time, the way a model's words can arrive.
  const sentences = [...[...reply].flatMap((letter) => buffer.push(letter)), ...buffer.flush()];
  return sentences.map((sentence) => gate.check(sentence).spoken).filter(Boolean);
}

describe("a \"No.\" before a promise", () => {
  const DEFERRAL = "I'll pass that on as a request, and Dana will confirm it with you.";
  it.each([
    ["No. Dana will come tomorrow at 5.", ["No.", DEFERRAL]],
    ["No. You're booked for Tuesday at 10.", ["No.", DEFERRAL]],
    ["Dana isn't free at 4 p.m. She will be there at 6 p.m. today.", [DEFERRAL]],
    ["It's not on Oak St. Dana will be there at 5.", [DEFERRAL]],
    ["No. 5 p.m. works for Dana.", ["No.", DEFERRAL]],
  ])("excuses nothing: %s", (reply, spoken) => expect(heard(reply)).toEqual(spoken));

  it.each([
    "Is that flat No. 12, on the second floor?",
    "I can't promise that Dr. Rao will be there tomorrow.",
    "I can't say if 5 p.m. tomorrow works for Dana.",
  ])("isn't seen in: %s", (reply) => expect(heard(reply)).toEqual([reply]));

  it("still says \"No.\" when nothing follows", () => expect(heard("No.")).toEqual(["No."]));
});

describe("promises in other words", () => {
  it.each([
    "You don't need to call again and Dana will be there tomorrow.",
    "Don't call anyone else and we'll fix it today.",
    "It isn't far, so Dana will be there by noon.",
    "No hace falta que llame y Dana irá mañana.",
    "आपको कॉल करने की ज़रूरत नहीं है और डाना कल आएंगे।",
    "Dana should be there by noon.",
    "Dana should arrive around five.",
    "We can squeeze you in tomorrow.",
    "I'll fit you in on Friday.",
    "Consider it done for Friday.",
    "I'll send Dana over tomorrow.",
    "We'll send a plumber out this afternoon.",
    "We'll have someone out there by noon.",
    "Someone will be with you within the hour.",
    "He'll be over at 5.",
    "Dana will swing past at 3.",
    "Dana is heading over to you now.",
    "Dana can be there at five.",
    "Dana can make it by noon.",
    "I'll get someone out to you today.",
    "Dana is going to pop over at noon.",
    "It's a date, Friday at 3.",
    "We'll take care of it tomorrow.",
    "I'll make sure Dana is there at five.",
    "Dana le espera mañana a las cinco.",
    "Le mandamos a alguien mañana.",
    "Dana puede estar ahí a las cinco.",
    "आशा कल आएंगी।",
    "आशा कल पहुँचेंगी।",
    "आशा कल आयेंगी।",
    "हम कल किसी को भेज देंगे।",
  ])("blocks: %s", (sentence) => expect(promiseProblem(sentence)).not.toBeNull());

  it.each([
    "I'll send Dana your message right away.",
    "I'll send that over to Dana.",
    "I'll send the details over to Dana now.",
    "I'll have Dana call you tomorrow.",
    "I'll be with you in a moment.",
    "The water should come back soon.",
    "I'll get you in touch with Dana.",
    "I'll make sure Dana gets your message today.",
    "The shut-off valve should be there under the sink.",
    "You should be home when they call.",
    "I'll ask if Dana can fit you in tomorrow.",
    "I can't squeeze you in, only Dana can.",
    "Is there water coming out of the ceiling?",
    "I don't have a time and I can't promise one.",
    "I can't promise a time and a price.",
    "I can't say Dana is free and will come tomorrow.",
    "There's no charge listed and Dana will confirm it.",
    "Can someone be there at five to let them in?",
    "Five people live there, got it.",
    "No puedo prometer una hora y Dana se la confirmará.",
    "¿Puede esperar hasta mañana?",
    "मैं समय और कीमत पक्की नहीं कर सकता।",
    "आपको आशा की कॉल कल आएगी।",
    "आपका संदेश आशा को भेज दिया जाएगा।",
  ])("leaves alone: %s", (sentence) => expect(promiseProblem(sentence)).toBeNull());
});
