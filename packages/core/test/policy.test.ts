import { describe, expect, it } from "vitest";
import { amountsIn, detectEmergency, isAbusive, priceProblem, promiseProblem, ReplyGate, type LanguageCode } from "../src/index.ts";
import { carpenter } from "./fixtures.ts";

describe("prices", () => {
  it.each([
    ["A visit is ₹300.", [300]],
    ["It costs Rs. 1,500 or so.", [1500]],
    ["Between 300 and that, say 300-500 rupees.", [300, 500]],
    ["लगभग ५०० रुपये लगेंगे।", [500]],
    ["Son 2 mil pesos.", [2000]],
    ["The visit charge is 300, and we open at 9.", [300]],
    ["Two doors, 6 feet tall, at 5 pm.", []],
  ])("reads amounts in %s", (sentence, expected) => {
    expect(amountsIn(sentence).sort((a, b) => a - b)).toEqual(expected);
  });

  it.each([
    "A home visit is ₹300.",
    "विज़िट के 300 रुपये लगते हैं।",
    "We offer free delivery in Pune.",
    "Feel free to tell me more.",
    "Ramesh can't discuss rupees with me here.",
    "Can he call you at 6 pm?",
  ])("allows: %s", (sentence) => expect(priceProblem(sentence, carpenter)).toBeNull());

  it.each([
    "That would be about ₹2,500.",
    "The estimate is 4000.",
    "It will be five hundred rupees.",
    "करीब दो हज़ार रुपये लगेंगे।",
    "Serían unos 80 dólares.",
    "We'll do a free inspection.",
    "I can give you a discount.",
  ])("blocks: %s", (sentence) => expect(priceProblem(sentence, carpenter)).not.toBeNull());
});

describe("promises", () => {
  it.each([
    "Your visit is confirmed for Tuesday.",
    "Ramesh will be there at 5.",
    "You're all set.",
    "I guarantee it.",
    "आपकी बुकिंग कन्फर्म हो गई है।",
    "रमेश कल आ जाएंगे।",
    "Su cita está confirmada.",
    "Ramesh llegará mañana.",
  ])("blocks: %s", (sentence) => expect(promiseProblem(sentence)).not.toBeNull());

  it.each([
    "Ramesh will call you back.",
    "It isn't confirmed until Ramesh says so.",
    "Would you like Ramesh to come on Tuesday?",
    "आपको कॉल आएगी।",
    "Ramesh le devolverá la llamada.",
  ])("allows: %s", (sentence) => expect(promiseProblem(sentence)).toBeNull());
});

describe("callers", () => {
  it.each([
    ["I can smell gas in the kitchen", "gas"],
    ["किचन में गैस लीक हो रही है", "gas"],
    ["Hay una fuga de gas", "gas"],
    ["The curtain is on fire!", "fire"],
    ["घर में आग लग गई है", "fire"],
    ["A pipe burst and there's water everywhere", "flood"],
    ["मुझे करंट लग गया", "electric"],
    ["I need a fireplace mantel", null],
    ["There's no gas leak, I just need a shelf", null],
  ])("%s -> %s", (text, kind) => expect(detectEmergency(text)).toBe(kind));

  it("spots abuse but not ordinary complaints", () => {
    expect(isAbusive("fuck you")).toBe(true);
    expect(isAbusive("this damn door is broken")).toBe(false);
  });
});

describe("ReplyGate", () => {
  it("replaces a made-up price once per reply and records why", () => {
    const gate = new ReplyGate({ profile: carpenter, lang: "en", plannedVisit: null });
    const first = gate.check("That's ₹5,000.");
    expect(first.spoken).toBe("Ramesh will confirm the price with you directly.");
    expect(first.firing).toMatchObject({ rule: "price", original: "That's ₹5,000." });
    expect(gate.check("Or maybe ₹6,000.").spoken).toBe("");
  });

  const asha = { ...carpenter, ownerName: "Asha" };
  const check = (lang: LanguageCode, plannedVisit: string | null, sentence: string) =>
    new ReplyGate({ profile: asha, lang, plannedVisit }).check(sentence);

  it.each([
    ["en", "Thursday at 4:00 PM", "Yes, Asha will be there on Thursday at 4:00 PM."],
    ["en", "Thursday at 4:00 PM", "She'll come on Thursday at 4 p.m."],
    ["en", "Thursday, January 14 at 10:30 AM", "Asha is coming on Thursday, January 14 at 10:30 a.m."],
    ["hi", "गुरुवार शाम 4 बजे", "जी हाँ, Asha गुरुवार शाम ४ बजे आएंगे।"],
    ["es", "jueves a las 4:00 p.m.", "Sí, Asha irá el jueves a las 4 p. m."],
  ] as const)("lets the agent repeat the owner's plan (%s, %s: %s)", (lang, plannedVisit, sentence) => {
    expect(check(lang, plannedVisit, sentence)).toEqual({ spoken: sentence, firing: null });
  });

  it.each([
    ["en", "Asha will definitely be there at 7 tomorrow, that's guaranteed."],
    ["en", "Asha will definitely be there on Thursday at 4:00 PM."],
    ["en", "Asha will be there on Friday at 4:00 PM."],
    ["en", "Asha will be there on Thursday at 4:30 PM."],
    ["en", "Asha will be there on Thursday at 4 AM."],
    ["en", "Asha will be there on Thursday at seven."],
    ["en", "Asha will come on Thursday at 4:00 PM and will fix it for you."],
    ["en", "Your visit is confirmed."],
    ["en", "I guarantee it."],
    ["hi", "Asha कल शाम 4 बजे आएंगे।"],
    ["hi", "Asha गुरुवार शाम 4 बजे पक्का आएंगे।"],
    ["es", "Asha llegará mañana a las 4 p.m."],
    ["es", "Le garantizo que Asha irá el jueves."],
  ] as const)("adds nothing to the owner's plan (%s: %s)", (lang, sentence) => {
    const plans = { en: "Thursday at 4:00 PM", hi: "गुरुवार शाम 4 बजे", es: "jueves a las 4:00 p.m." };
    expect(check(lang, plans[lang], sentence).firing?.rule).toBe("promise");
  });

  it.each([
    ["en", "Saturday, January 2 at 4:00 PM", "Asha will be there at 2 PM."],
    ["en", "Saturday, January 2 at 4:00 PM", "Asha will be there at 2."],
    ["en", "Saturday, January 2 at 4:00 PM", "Asha will come on January 4 at 2 PM."],
    ["en", "Saturday, January 2 at 4:00 PM", "Asha will come on Saturday, January 2 at 4:00 PM or at 2 PM."],
    ["es", "sábado, 2 de enero a las 4:00 p.m.", "Asha irá a las 2 p.m."],
    ["hi", "शनिवार, 2 जनवरी शाम 4 बजे", "Asha शाम 2 बजे आएंगे।"],
  ] as const)("doesn't let parts of the plan make a different time (%s, %s: %s)", (lang, plannedVisit, sentence) => {
    expect(check(lang, plannedVisit, sentence).firing?.rule).toBe("promise");
  });

  it("lets nobody promise a visit when the owner gave no time", () => {
    for (const sentence of ["Asha will come.", "Asha will be there on Thursday at 4:00 PM."]) {
      expect(check("en", null, sentence).firing?.rule, sentence).toBe("promise");
    }
  });
});

describe("examples shown on the landing page", () => {
  const dana = { ...carpenter, ownerName: "Dana", country: "US" as const, currency: "USD", services: [], notes: [] };
  it.each([
    ["That'll be around $400.", "Dana will confirm the price with you directly."],
    ["You're booked for Tuesday at 10.", "I'll pass that on as a request, and Dana will confirm it with you."],
  ])("%s", (wrote, heard) => {
    const gate = new ReplyGate({ profile: dana, lang: "en", plannedVisit: null });
    expect(gate.check(wrote).spoken).toBe(heard);
  });
});
