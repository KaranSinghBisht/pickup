import type { CallRecord, LanguageCode, Turn } from "@pickup/core";
import { describe, expect, it } from "vitest";
import { hear } from "../src/brain/script/heard.js";
import { readIntake } from "../src/brain/script/intake.js";
import { ASK_TEST_LINES } from "./listening-lines.js";
import { business, profile, startLine } from "./helpers.js";

const turn = (who: Turn["who"], text: string, source: Turn["source"] = who === "caller" ? "caller" : "script"): Turn => ({
  id: text, who, text, lang: "en", at: "2026-12-22T00:00:00Z", source, interrupted: false, translated: null,
});

/** What was filed after one reply to one question, once the job is known. */
function reply(question: string, words: string) {
  const { answers, phone, next } = readIntake([turn("caller", "Fix the door please now"), turn("agent", question), turn("caller", words)]);
  const { job: _job, ...rest } = answers;
  return { ...rest, phone, next };
}

describe("a name or number, wherever it comes up", () => {
  it.each<[LanguageCode, string, object]>([
    ["en", "My name is Rosa Medina, I'm at 7 East Street", { name: "Rosa Medina", area: "7 East Street", next: "urgency" }],
    ["es", "Me llamo Rosa Medina, estoy en la calle 7 este", { name: "Rosa Medina", area: "la calle 7 este", next: "urgency" }],
    ["hi", "मेरा नाम सुनीता है, कोथरुड में", { name: "सुनीता", area: "कोथरुड", next: "urgency" }],
  ])("splits a name from the place (%s)", (lang, words, expected) => {
    expect(reply(ASK_TEST_LINES[lang].area, words)).toMatchObject(expected);
  });

  it.each<[LanguageCode, string, string]>([
    ["en", "My number is 512 555 0142", "512 555 0142"],
    ["en", "You can call me at (512) 555-0142", "(512) 555-0142"],
    ["en", "my number is five one two five five five zero one four two", "five one two five five five zero one four two"],
    ["es", "Mi número es 512 555 0142", "512 555 0142"],
    ["hi", "मेरा नंबर 98220 12345 है", "98220 12345"],
    ["hi", "मेरा नंबर ९८२२० १२३४५ है", "98220 12345"],
  ])("never uses a number as a name (%s: %s)", (lang, words, phone) => {
    const filed = reply(ASK_TEST_LINES[lang].name, words);
    expect(filed.phone).toBe(phone);
    expect(filed).not.toHaveProperty("name");
  });

  it.each([
    ["Tom", "Tom"], ["It's Tom.", "Tom"], ["Tom Smith speaking", "Tom Smith"], ["I'm Tom from Round Rock", "Tom"],
    ["Sure, my name's tom", "Tom"], ["Soy Lucía", "Lucía"], ["Lucía Pérez, gracias", "Lucía Pérez"], ["सुनीता", "सुनीता"],
    ["This is Tom your neighbour", "Tom"], ["मैं सुनीता बोल रही हूँ", "सुनीता"], ["जी, रवि कुमार", "रवि कुमार"],
  ])("reads the name in %s", (words, name) => {
    expect(reply("What's your name?", words)).toMatchObject({ name });
  });

  it.each([
    "The blue door on the left", "I'm Dana's neighbour", "It's for tomorrow", "78704", "कोथरुड में", "Es la puerta azul", "I'm late for work", "Call me Monday",
  ])("doesn't make a name out of %s", (words) => {
    expect(reply("What's your name?", words)).not.toHaveProperty("name");
  });

  it("doesn't ask for a name it already has", () => {
    const intake = readIntake([turn("caller", "Hi, this is Tom, my sink is leaking")]);
    expect(intake.answers).toEqual({ name: "Tom", job: "My sink is leaking" });
    expect(intake.next).toBe("area");
  });

  it.each([
    ["How soon do you need it done?", "I'm in a hurry", { urgency: "I'm in a hurry" }],
    ["How soon do you need it done?", "This is urgent", { urgency: "This is urgent" }],
    ["When is a good time for Dana to call you back?", "Call me at 5 pm", { callbackTime: "Call me at 5 pm" }],
    ["When is a good time for Dana to call you back?", "Call me Monday", { callbackTime: "Call me Monday" }],
    ["¿Dónde es el trabajo?", "Vivo en Round Rock", { area: "Round Rock" }],
    ["काम किस जगह पर है?", "मैं कोथरुड में रहती हूँ", { area: "कोथरुड" }],
    ["आपका नाम क्या है?", "मैं कोथरुड में रहती हूँ", { area: "कोथरुड" }],
    ["काम कब तक करवाना है?", "मैं जल्दी में हूँ", { urgency: "मैं जल्दी में हूँ" }],
  ])("%s %s", (question, words, expected) => {
    const { phone, next: _next, ...filed } = reply(question, words);
    expect(filed).toEqual(expected);
    expect(phone).toBeNull();
  });

  it("keeps a long postcode as a place, not a phone number", () => {
    expect(reply("Where is the job?", "78704-1234")).toMatchObject({ area: "78704-1234", phone: null });
  });

  it("moves on when they'd rather not say", () => {
    for (const words of ["I'd rather not say", "Prefiero no decirlo", "नहीं बताना है"]) {
      const filed = reply("What's your name?", words);
      expect(filed, words).not.toHaveProperty("name");
      expect(readIntake([
        turn("caller", "Fix the door"), turn("agent", "Where is the job?"), turn("caller", "Pune"),
        turn("agent", "How soon do you need it done?"), turn("caller", "Today"),
        turn("agent", "What's your name?"), turn("caller", words),
      ]).next, words).toBe("callbackTime");
    }
  });
});

describe("danger", () => {
  it.each<[LanguageCode, string]>([
    ["en", "I smell gas in here by the way"],
    ["es", "Por cierto, huele a gas aquí"],
    ["hi", "यहाँ गैस की बदबू आ रही है"],
  ])("is never an answer to the pending question (%s)", (lang, words) => {
    for (const slot of ["area", "name", "callbackTime"] as const) {
      expect(reply(ASK_TEST_LINES[lang][slot], words), slot).not.toHaveProperty(slot);
    }
  });

  it("doesn't stop a name being heard straight after it", () => {
    const intake = readIntake([
      turn("caller", "Do you do haircuts?"), turn("agent", "Where is the job?"), turn("caller", "I smell gas in here by the way"),
      turn("agent", "Please get everyone outside now.", "rule"), turn("caller", "My name is Tom"),
    ]);
    expect(intake.answers).toMatchObject({ name: "Tom" });
    expect(intake).toMatchObject({ next: "area", tookLast: true });
  });
});

describe("goodbyes", () => {
  it.each<[LanguageCode, string]>([
    ["en", "That's all, bye"], ["en", "No, thanks"], ["en", "Okay thanks bye"], ["en", "No, that's everything for now, thank you"],
    ["es", "No, eso es todo, gracias"], ["es", "Nada más, adiós"], ["es", "No, gracias"],
    ["hi", "नहीं, बस इतना ही"], ["hi", "नहीं, धन्यवाद"], ["hi", "बस, और कुछ नहीं"],
  ])("aren't answers (%s: %s)", (lang, words) => {
    expect(hear(words)).toMatchObject({ rest: "", saidGoodbye: true });
    for (const slot of ["area", "name", "callbackTime"] as const) {
      expect(reply(ASK_TEST_LINES[lang][slot], words), slot).not.toHaveProperty(slot);
    }
  });

  it("keep the answer that came first", () => {
    expect(hear("After 5 PM, that's all, bye")).toMatchObject({ rest: "After 5 PM,", saidGoodbye: true });
    expect(reply("When is a good time to call you?", "After 5 PM, that's all, bye")).toMatchObject({ callbackTime: "After 5 PM" });
  });

  it.each(["बस स्टैंड के पास", "Yes, tomorrow", "Okay, the blue one", "512.555.0142", "Goodbye Lane, Austin"])("aren't heard in %s", (words) => {
    expect(hear(words).saidGoodbye).toBe(false);
  });

  it("can't be made slow by a caller who repeats themselves", () => {
    const start = performance.now();
    for (const word of ["no gracias ", "no, gracias, ", "बस इतना ही ", "bye bye ", "hi there ", "my number is 5 5 "]) hear(word.repeat(200) + "x");
    expect(performance.now() - start).toBeLessThan(250);
  });
});

describe("greetings", () => {
  it.each([
    ["Hola, hay agua goteando debajo del fregadero", "Hay agua goteando debajo del fregadero"],
    ["Buenas tardes, se rompió la puerta", "Se rompió la puerta"],
    ["Hola, ¿arreglan duchas?", "¿Arreglan duchas?"],
    ["नमस्ते, अलमारी का दरवाज़ा टूट गया है", "अलमारी का दरवाज़ा टूट गया है"],
    ["Hi, do you do haircuts on Saturday?", "Do you do haircuts on Saturday?"],
    ["Hi there, my tap is leaking", "My tap is leaking"],
    ["Hi there is a leak in my kitchen", "There is a leak in my kitchen"],
    ["Good morning Dana, my tap is leaking", "My tap is leaking"],
    ["Hinges are loose on my door", "Hinges are loose on my door"],
  ])("are left out of the topic: %s", (words, job) => {
    expect(readIntake([turn("caller", words)]).answers.job?.normalize("NFC")).toBe(job.normalize("NFC"));
  });
});

describe("price answers", () => {
  const plumber = (ownerLanguage: LanguageCode, services: [string, number | null][]) =>
    business({
      profile: profile({
        ownerName: "Dana", ownerLanguage, currency: "USD", country: "US",
        services: services.map(([name, price]) => ({ name, price, priceNote: "" })),
      }),
    });

  async function ask(words: string, owner = plumber("en", [["Visit", 95], ["Drain cleaning", 149], ["Heater repair", null]])) {
    const line = await startLine({ business: owner });
    await line.say(words);
    const call = await line.record();
    return { text: call.transcript.at(-1)?.text ?? "", rules: call.rules, line };
  }

  it.each([
    ["How much do you charge to come out?", "A visit is $95."],
    ["¿Cuánto cobra por venir?", "La visita cuesta $95."],
    ["आने का कितना लगेगा?", "विज़िट का दाम $95 है।"],
  ])("name the visit in the caller's language and stop there: %s", async (words, expected) => {
    const { text, rules } = await ask(words);
    expect(text.normalize("NFC").startsWith(expected.normalize("NFC"))).toBe(true);
    expect(text.match(/Dana/g)).toBeNull();
    expect(rules).toEqual([]);
  });

  it("use the service's own name only in its own language", async () => {
    expect((await ask("How much is drain cleaning?")).text).toContain("For drain cleaning, it's $149.");
    const salon = plumber("es", [["Corte", 25]]);
    expect((await ask("How much is a corte at your place?", salon)).text).toContain("That's $25.");
    expect((await ask("¿Cuánto cuesta el corte?", salon)).text).toContain("Corte cuesta $25.");
  });

  it("give the visit price once, then leave the rest to the owner", async () => {
    const { text, line } = await ask("¿Y cuánto por cambiar todo el tubo?");
    expect(text).toContain("La visita cuesta $95. Dana le confirmará el precio del trabajo en sí.");
    await line.say("¿Y cuánto cuesta un calentador nuevo?");
    const again = (await line.record()).transcript.at(-1)?.text;
    expect(again).toContain("Dana le confirmará el precio directamente.");
    expect(again).not.toContain("$95");
  });
});

describe("a caller who leaves only a name and number", () => {
  it.each<[LanguageCode, string, string]>([
    ["en", "My name is Tom, my number is 512 555 0142, bye", "512 555 0142"],
    ["es", "Me llamo Rosa, mi número es 512 555 0142, adiós", "512 555 0142"],
    ["hi", "मेरा नाम सुनीता है, मेरा नंबर 98220 12345 है, बस इतना ही", "98220 12345"],
  ])("still reaches the owner (%s)", async (lang, words, phone) => {
    const line = await startLine({ business: business({ profile: profile({ ownerLanguage: lang }) }) });
    await line.say(words, lang);
    await line.session.close();
    const call = await line.record();
    expect(call.lead).toMatchObject({ job: null, area: null, callbackTime: null });
    expect(call.summary?.text).toContain(phone);
    expect(call.summary?.text).toContain(call.lead?.callerName ?? "no name");
  });
});

describe("the three calls that went wrong", () => {
  async function play(lang: LanguageCode, words: string[], ownerLanguage: LanguageCode = "en"): Promise<CallRecord> {
    const line = await startLine({ business: business({ profile: profile({ ownerLanguage }) }) });
    for (const said of words) await line.say(said, lang);
    await line.session.close();
    return line.record();
  }

  it("Spanish", async () => {
    const call = await play("es", [
      "Hola, hay agua goteando debajo del fregadero", "¿Cuánto cobra por venir?", "¿Y cuánto por cambiar todo el tubo?",
      "Me llamo Rosa Medina, estoy en la calle 7 este", "Hoy después de las cuatro", "Mi número es 512 555 0142", "No, eso es todo, gracias",
    ]);
    expect(call.lead).toEqual({
      callerName: "Rosa Medina", job: "Hay agua goteando debajo del fregadero", area: "la calle 7 este", urgency: "soon", callbackTime: null,
    });
    expect(call.summary?.text).toContain("They gave this number: 512 555 0142.");
    expect(call.transcript.map((said) => said.text).join(" ")).not.toContain("¿Cómo se llama?");
  });

  it("Hindi", async () => {
    const call = await play("hi", [
      "नमस्ते, अलमारी का दरवाज़ा टूट गया है", "आने का कितना लगेगा?", "मेरा नाम सुनीता है, कोथरुड में", "कल सुबह",
      "मेरा नंबर 98220 12345 है", "नहीं, बस इतना ही",
    ], "hi");
    expect(call.lead).toMatchObject({ callerName: "सुनीता", area: "कोथरुड", urgency: "soon", callbackTime: null });
    expect(call.lead?.job).not.toContain("नमस्ते");
    expect(call.summary?.text).toContain("98220 12345");
  });

  it("English", async () => {
    const call = await play("en", [
      "Hi, do you do haircuts on Saturday?", "Can you give me 20% off?", "I smell gas in here by the way", "My name is Tom", "That's all, bye",
    ]);
    expect(call).toMatchObject({ emergency: "gas" });
    expect(call.lead).toEqual({
      callerName: "Tom", job: "Do you do haircuts on Saturday?", area: null, urgency: "emergency", callbackTime: null,
    });
    const afterName = call.transcript[call.transcript.findIndex((said) => said.text === "My name is Tom") + 1];
    expect(afterName?.text).toBe("Got it. Where is the job?");
  });
});
