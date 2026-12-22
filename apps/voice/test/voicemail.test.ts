import { afterEach, describe, expect, it } from "vitest";
import { isVoicemail, saysYes, soundsRecorded } from "../src/call/voicemail.js";
import { newCall } from "../src/call/record.js";
import { MemoryStore } from "../src/store/memory.js";
import { testApp, TWILIO_ENV, type TestApp } from "./app-helpers.js";
import { business, profile, startLine, waitFor } from "./helpers.js";
import { CALLER, pathOf, relay, ticketIn, webhook } from "./twilio-helpers.js";

/** Only words a recording says. A person on the phone has no reason to. */
const GREETINGS = [
  "Hi, you've reached Dana. I can't come to the phone right now, so please leave a message after the tone.",
  "You have reached the voicemail of 4 1 5 5 5 5 0 1 2 3.",
  "Your call has been forwarded to an automated voice messaging system.",
  "The person you are trying to reach is not available. At the tone, please record your message.",
  "The mailbox is full and cannot accept any messages at this time.",
  "The number you have dialed is not in service.",
  "Hola, ahora no puedo atender tu llamada. Deja tu mensaje después de la señal.",
  "Ha sido transferido al buzón de voz.",
  "El número que usted marcó no está disponible.",
  "आप जिस नंबर पर कॉल कर रहे हैं वह अभी स्विच ऑफ है।",
  "कृपया बीप के बाद अपना संदेश छोड़ें।",
  "The mailbox belonging to Tom is full.",
  "Your call cannot be completed as dialed.",
];
/** Things people say. Hanging up on one of them is worse than talking to a machine. */
const PEOPLE = [
  "Sí, soy la persona que llamó",
  "¿Me deja su nombre?",
  "I can't take your call right now, I'm driving",
  "You've reached Smith Dental, how can I help?",
  "Please leave a message with my husband too",
  "Yes, that works",
  "I'm not available right now, can you do Friday?",
  "You've reached me at a bad time, call back at five",
  "You've reached the wrong number",
  "I can't come to the phone for long, what is it?",
  "Leave your name and number and I'll get back to you.",
  "Can I leave a message for him?",
  "He can leave me a voicemail if I miss him",
  "My mailbox is by the gate, leave the bill there",
  "The person you are trying to reach is my sister, hold on",
  "The number you dialed is my work phone, but go ahead",
  "Tell him to leave the key after the gate",
  "Sí, que me deje un mensaje",
  "Deje su mensaje conmigo y yo se lo doy",
  "El número que marcó es el de mi esposa",
  "No puedo atender su llamada ahora, estoy manejando",
  "No puedo el jueves, mejor el viernes",
  "हाँ, ठीक है",
  "गुरुवार को मैं घर पर उपलब्ध नहीं हूँ",
  "आप जिस व्यक्ति से बात करना चाहते हैं वो मेरे भाई हैं",
  "अपना संदेश छोड़ दीजिए, मैं बता दूँगी",
];

/** Recordings say these, but so do people, so nobody is hung up on. */
const EITHER = [
  "You've reached Maria, please leave your name and number.",
  "I can't take your call right now",
  "Hola, no puedo atender su llamada. Deje su mensaje.",
  "अभी बात नहीं हो सकती, अपना संदेश छोड़ दीजिए",
  "I'm not available, leave your details",
  "Hi, if you record your name and reason for calling, I'll see if this person is available.",
  "To page this person, press five now.",
  "Para dejar un mensaje, marque uno.",
  "Diga su nombre y el motivo de su llamada.",
  "संदेश छोड़ने के लिए एक दबाएँ",
  "Hey, it's Sam. Sorry I missed you, I'll call you back as soon as I can.",
  "The person you're calling is using a screening service. Go ahead and say your name and why you're calling.",
  "This is Tom Baker. I'm not available, leave your details and I'll get back to you.",
  "Hello, no one is available to take your call.",
  "Este es el teléfono de Carlos, ahora no estoy disponible, deje sus datos.",
  "नमस्ते, मैं रवि, अभी फ़ोन नहीं उठा सकता, मैसेज छोड़ दें।",
  "आप जिस व्यक्ति से संपर्क करना चाहते हैं वह अभी दूसरी कॉल पर व्यस्त है।",
];
const ANSWERS = ["Yes, that works", "Sí, perfecto", "No puedo el jueves, mejor el viernes", "हाँ, ठीक है", "I'm not available right now, can you do Friday?", "Who's calling?", "What's the reason for your call?", "¿Cuál es el motivo de su llamada?"];

describe("telling a recorded greeting from a person", () => {
  it.each(EITHER)("isn't sure about: %s", (words) => {
    expect(isVoicemail(words)).toBe(false);
    expect(soundsRecorded(words)).toBe(true);
  });
  it.each(ANSWERS)("takes as an answer: %s", (words) => expect(soundsRecorded(words)).toBe(false));
  it.each(GREETINGS)("hears a machine in: %s", (words) => expect(isVoicemail(words)).toBe(true));
  it.each(PEOPLE)("hears a person in: %s", (words) => expect(isVoicemail(words)).toBe(false));
});

describe("a yes beside words that sound recorded", () => {
  it.each([
    "Hi, this is Maria. Please make sure to leave your name and number.",
    "You've reached Tom. I'm not sure when I'll be back, so leave a message.",
    "You've reached Dana's phone. Leave a message, yes, even you, Mom.",
    "Bienvenido a Claro. Deje su mensaje.",
    "नमस्ते जी, मैसेज छोड़ दीजिए।",
    "You've reached Sam. If it's urgent, text me, otherwise a message is fine, that's okay too. Leave your name.",
    "Hi, you've reached Maria. Be sure to say your name.",
    "You've reached Sam. Leave your name and number and I'll be sure to get back to you.",
  ])("isn't in a greeting: %s", (words) => {
    expect(soundsRecorded(words)).toBe(true);
    expect(saysYes(words)).toBe(false);
  });

  it.each([
    "Oh yes, I know why you're calling. That works.",
    "Yes, that works. Sorry, say your name again.",
    "Yes that's fine, just leave the details with my wife",
    "Yes, fine, leave your number with my office",
    "Sí, perfecto, ya sé el motivo de la llamada.",
    "Yes that's fine, and if I'm out just leave a message with my wife",
    "Yes, that works. You've reached me at a good time!",
    "Maria's phone, you've reached her husband. Yes, tell Asha that's fine",
    "I can't come to the phone, I'm cooking, but yes that works",
    "जी, मैसेज छोड़ दीजिए, ठीक है",
    "Claro, deje su mensaje con mi esposa.",
  ])("is in a person's answer: %s", (words) => expect(saysYes(words)).toBe(true));
});

describe("a greeting on a call back", () => {
  async function phoneBack(speakingMs = () => 0) {
    const store = new MemoryStore();
    const call = newCall({ id: "parent", business: business(), channel: "practice", brain: "script", now: new Date() });
    const parent = {
      ...call,
      callerLanguage: "en" as const,
      status: "ready" as const,
      decision: { kind: "accept" as const, when: null, decidedAt: call.startedAt, status: "waiting" as const, outcome: null, customerReply: null, callbackCallId: null },
    };
    await store.saveCall(parent);
    const line = await startLine({ store, start: { parent }, speakingMs });
    return { line, decision: async () => (await store.getCall("parent"))?.decision };
  }
  const unanswered = { status: "failed", outcome: "no_answer", customerReply: null };

  it("is never the customer's answer, and we say goodbye before hanging up", async () => {
    const { line, decision } = await phoneBack();
    const before = line.spoken().length;
    await line.say(GREETINGS[0] ?? "");
    await waitFor(async () => (await line.record()).status === "ready");
    expect(await decision()).toMatchObject(unanswered);
    expect(line.spoken().slice(before)).toMatch(/recording.*Goodbye/);
  });

  it("leaves room for a person to say they're there after all", async () => {
    const { line, decision } = await phoneBack(() => 60_000);
    await line.say(GREETINGS[0] ?? "");
    await line.say("No, I'm here!");
    expect(line.spoken().split("Is that okay?")).toHaveLength(3);
    await line.say("Yes, that works");
    expect(line.spoken()).toContain("I'll let Asha know");
    await line.session.close();
    expect(await decision()).toMatchObject({ status: "done", outcome: "agreed" });
  });

  it.each(["Hang on, let me get a pen", "To page this person, press five now."])("leaves us unsure when what follows isn't an answer (%s)", async (next) => {
    const { line, decision } = await phoneBack(() => 60_000);
    await line.say(GREETINGS[0] ?? "");
    await line.say(next);
    await line.session.close();
    expect(await decision()).toMatchObject({ status: "failed", outcome: "maybe_recording", customerReply: null });
  });

  it.each([
    ["one short greeting", ["You've reached Maria. I can't come to the phone, leave your name and number."]],
    ["a greeting that arrives in pieces", ["Hi, this is Maria", "I can't come to the phone right now", "Please leave me a message"]],
    ["a greeting after a refusal", ["I can't", "Leave a message and I'll call you"]],
  ])("isn't passed off as the customer's answer when we can't be sure (%s)", async (_name, pieces) => {
    const { line, decision } = await phoneBack(() => 60_000);
    for (const piece of pieces) await line.say(piece);
    await line.session.close();
    expect(await decision()).toMatchObject({ status: "failed", outcome: "maybe_recording", customerReply: null });
  });

  it("doesn't stop a person who sounded like one from answering", async () => {
    const { line, decision } = await phoneBack(() => 60_000);
    await line.say("You've reached Smith Dental, how can I help?");
    await line.say("Yes, that works");
    await line.session.close();
    expect(await decision()).toMatchObject({ status: "done", outcome: "agreed", customerReply: "Yes, that works" });
  });

  it.each([
    "Yes that's fine, and if I'm out just leave a message with my wife",
    "Maria's phone, you've reached her husband. Yes, tell Asha that's fine",
    "Oh yes, I know why you're calling. That works.",
  ])("doesn't lose a yes that mentions a message (%s)", async (words) => {
    const { line, decision } = await phoneBack(() => 60_000);
    await line.say(words);
    await line.session.close();
    expect(await decision()).toMatchObject({ status: "done", outcome: "agreed", customerReply: words });
  });

  it("is only looked for in the first thing we hear", async () => {
    const { line, decision } = await phoneBack(() => 60_000);
    await line.say("Hang on, let me get a pen");
    await line.say("Do I leave him a message after the tone?");
    await line.session.close();
    expect(line.spoken()).not.toContain("recording");
    expect(await decision()).toMatchObject({ outcome: "unclear" });
  });

  it.each(["Please leave a message with my husband too", "And leave him a message after the tone"])(
    "never replaces an answer the customer already gave (%s)",
    async (afterwards) => {
      const { line, decision } = await phoneBack(() => 60_000);
      await line.say("Yes, that works");
      await line.say(afterwards);
      await line.session.close();
      expect(await decision()).toMatchObject({ status: "done", outcome: "agreed", customerReply: "Yes, that works" });
    },
  );
});

describe("Twilio's machine detection", () => {
  let current: TestApp | null = null;
  afterEach(async () => {
    await current?.app.close();
    current = null;
  });

  async function phonedBack() {
    const line = (current = await testApp({ ...TWILIO_ENV, CAP_CALL_MINUTES_PER_DAY: "9" }));
    const owned = business({ id: "asha", profile: profile({ country: "US" }) });
    await line.store.saveBusiness(owned);
    const call = newCall({ id: "c1", business: owned, channel: "phone", brain: "script", callerNumber: CALLER, now: new Date() });
    await line.store.saveCall({ ...call, callerLanguage: "en", status: "ready" });
    await line.api("POST", "/api/calls/c1/decision", { kind: "call_back", when: null });
    const [placed] = line.phone.placed;
    if (!placed || !("webhook" in placed.onAnswer)) throw new Error("The call back didn't ask who answers");
    const { webhook: url } = placed.onAnswer;
    return {
      line,
      placed,
      answeredBy: (AnsweredBy: string) => webhook(line, pathOf(url), { AnsweredBy }),
      forged: () => webhook(line, pathOf(url), { AnsweredBy: "human" }, "forged"),
      decision: async () => (await line.store.getCall("c1"))?.decision,
    };
  }

  it.each(["machine_start", "fax"])("hangs up on %s and tells the owner nobody answered", async (who) => {
    const { line, placed, answeredBy, decision } = await phonedBack();
    const answer = await answeredBy(who);
    expect(answer.body).toContain("<Hangup/>");
    expect(answer.body).not.toContain("ConversationRelay");
    expect(await decision()).toMatchObject({ status: "failed", outcome: "no_answer", customerReply: null });
    // The minutes come back as usual, and the owner can try again.
    await webhook(line, pathOf(placed.statusUrl), { CallStatus: "completed", CallDuration: "4" });
    expect((await line.api("POST", "/api/calls/c1/decision", { kind: "call_back", when: null })).status).toBe(200);
  });

  it.each(["human", "unknown"])("connects %s, because a person must never be hung up on", async (who) => {
    const { line, answeredBy, decision } = await phonedBack();
    const { received } = await relay(line, ticketIn((await answeredBy(who)).body));
    await waitFor(() => received.length >= 2);
    expect(await decision()).toMatchObject({ status: "calling" });
  });

  it("only believes Twilio, and only about a call we placed", async () => {
    const { line, forged } = await phonedBack();
    expect((await forged()).statusCode).toBe(403);
    expect((await webhook(line, "/twilio/answered?call=made-up", { AnsweredBy: "human" })).body).toContain("<Hangup/>");
  });

  it("isn't used when a visitor asks to be rung, so they don't wait in silence", async () => {
    const line = (current = await testApp(TWILIO_ENV));
    await line.api("POST", "/api/call-me", { number: CALLER });
    expect(line.phone.placed[0]?.onAnswer).toHaveProperty("twiml");
  });
});
