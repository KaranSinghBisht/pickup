import type { CallRecord, Decision, DecisionKind } from "@pickup/core";
import { describe, expect, it } from "vitest";
import { callbackOpening, spokenTime } from "../src/call/callback-lines.js";
import { newCall } from "../src/call/record.js";
import { MemoryStore } from "../src/store/memory.js";
import { business, FakeModel, profile, startLine, waitFor } from "./helpers.js";

const IN_TWO_DAYS = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();

function decided(kind: DecisionKind, when: string | null): CallRecord & { decision: Decision } {
  const call = newCall({ id: "parent", business: business(), channel: "practice", brain: "script", now: new Date() });
  const decision: Decision = {
    kind, when, decidedAt: call.startedAt, status: "waiting", outcome: null, customerReply: null, callbackCallId: null,
  };
  const summary = { lang: "en" as const, headline: "Door", text: "Door", jobForCaller: "your kitchen door" };
  return { ...call, callerLanguage: "en", status: "ready", summary, decision };
}

async function phoneBack(kind: DecisionKind, when: string | null = IN_TWO_DAYS, brain?: FakeModel) {
  const store = new MemoryStore();
  const parent = decided(kind, when);
  await store.saveCall(parent);
  const line = await startLine({ store, start: { parent }, ...(brain && { brain }) });
  return { line, decision: async () => (await store.getCall("parent"))?.decision };
}

describe("phoning the customer back", () => {
  it("opens with the owner's decision in fixed words", async () => {
    const { line, decision } = await phoneBack("accept");
    expect(line.spoken()).toContain("your kitchen door");
    expect(line.spoken()).toContain("Asha can take the job");
    expect(await decision()).toMatchObject({ status: "calling", callbackCallId: line.session.call.id });
    expect((await line.record()).transcript.every((turn) => turn.source === "fixed")).toBe(true);
  });

  it("lets only one of two tabs phone back about the same call", async () => {
    const store = new MemoryStore();
    const parent = decided("accept", IN_TWO_DAYS);
    await store.saveCall(parent);
    const both = await Promise.allSettled([startLine({ store, start: { parent } }), startLine({ store, start: { parent } })]);
    expect(both.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
    expect((await store.listCalls("asha")).filter((call) => call.kind === "callback")).toHaveLength(1);
  });

  it("records a yes", async () => {
    const { line, decision } = await phoneBack("accept");
    await line.say("Yes, that works");
    await waitFor(async () => (await line.record()).status === "ready");
    expect(await decision()).toMatchObject({ status: "done", outcome: "agreed", customerReply: "Yes, that works" });
  });

  it("keeps the answer when the customer agrees and hangs up at once", async () => {
    const { line, decision } = await phoneBack("accept");
    void line.say("Yes, perfect");
    await line.session.close();
    expect(await decision()).toMatchObject({ status: "done", outcome: "agreed" });
  });

  it("asks for a better time and passes it on", async () => {
    const { line, decision } = await phoneBack("accept");
    await line.say("No, I can't do that day");
    await line.say("Friday after four");
    await waitFor(async () => (await line.record()).status === "ready");
    expect(await decision()).toMatchObject({ outcome: "cannot_make_it", customerReply: "Friday after four" });
  });

  it("takes a declined job as heard", async () => {
    const { line, decision } = await phoneBack("decline", null);
    await line.say("Oh okay, thanks anyway");
    await waitFor(async () => (await line.record()).status === "ready");
    expect(await decision()).toMatchObject({ status: "done", outcome: "acknowledged" });
  });

  it("answers a question, then still needs an answer", async () => {
    const { line, decision } = await phoneBack("accept");
    await line.say("How much is a visit?");
    expect(line.spoken()).toContain("300");
    await line.session.close();
    expect(await decision()).toMatchObject({ status: "failed", outcome: "unclear", customerReply: "How much is a visit?" });
  });

  it("says nobody answered when the customer never spoke", async () => {
    const { line, decision } = await phoneBack("call_back");
    await line.session.close();
    expect(await decision()).toMatchObject({ status: "failed", outcome: "no_answer", customerReply: null });
  });
});

describe("a customer who talks over the introduction", () => {
  const cutIn = async (heard: string, words: string) => {
    const { line, decision } = await phoneBack("accept");
    const before = line.spoken().length;
    await line.session.receive({ type: "interrupt", utteranceUntilInterrupt: heard });
    await line.say(words);
    return { line, decision, said: line.spoken().slice(before) };
  };

  it("hasn't agreed to a plan they never heard", async () => {
    const { line, decision, said } = await cutIn("Hi, this is Asha's AI", "Yes");
    expect(said).toContain("Asha can take the job and plans to come on");
    expect(await decision()).toMatchObject({ status: "calling", outcome: null });
    await line.say("Yes, that works");
    await waitFor(async () => (await line.record()).status === "ready");
    expect(await decision()).toMatchObject({ status: "done", outcome: "agreed", customerReply: "Yes, that works" });
  });

  it("is asked again when they cut in before the time", async () => {
    const { decision, said } = await cutIn("Asha can take the job and plans to", "Yes okay");
    expect(said).toContain("Does that work for you?");
    expect(await decision()).toMatchObject({ outcome: null });
  });

  it("counts once they've heard the time, even if they didn't wait for the question", async () => {
    const plan = callbackOpening({ profile: profile(), lang: "en", decision: "accept", when: IN_TWO_DAYS, job: "door", now: new Date() }).plan;
    const { line, decision } = await cutIn(plan.replace(/ Does that.*/u, " Does"), "Yes");
    await waitFor(async () => (await line.record()).status === "ready");
    expect(await decision()).toMatchObject({ status: "done", outcome: "agreed" });
  });

  it("is left unclear when they never let it finish", async () => {
    const { line, decision } = await cutIn("Hi", "Yes");
    for (let time = 0; time < 2; time += 1) {
      await line.session.receive({ type: "interrupt", utteranceUntilInterrupt: "Asha can" });
      await line.say("Yes yes");
    }
    await waitFor(async () => (await line.record()).status === "ready");
    expect(await decision()).toMatchObject({ status: "failed", outcome: "unclear" });
  });
});

describe("what the model may say about the visit", () => {
  const visit = (lang: "en" | "es") => spokenTime(IN_TWO_DAYS, lang, profile().timezone, new Date());
  const ask = async (when: string | null, reply: string, lang?: string) => {
    const { line } = await phoneBack("accept", when, new FakeModel([reply]));
    const before = line.spoken().length;
    await line.say(lang === "es" ? "¿Cuándo dijo que viene?" : "When did you say that was?", lang);
    return { said: line.spoken().slice(before), rules: (await line.record()).rules.map(({ rule }) => rule) };
  };

  it.each([null, IN_TWO_DAYS])("is never a promise of its own (planned for %s)", async (when) => {
    const { said, rules } = await ask(when, "Asha will definitely be there at 7 tomorrow, that's guaranteed.");
    expect(said).not.toMatch(/definitely|guaranteed|tomorrow/);
    expect(rules).toEqual(["promise"]);
  });

  it("can be the owner's plan, in the language being spoken", async () => {
    const english = await ask(IN_TWO_DAYS, `Asha will come on ${visit("en")}.`);
    expect(english).toMatchObject({ said: expect.stringContaining("Asha will come on"), rules: [] });
    const spanish = await ask(IN_TWO_DAYS, `Asha irá el ${visit("es")}`, "es");
    expect(spanish).toMatchObject({ said: expect.stringContaining("Asha irá el"), rules: [] });
  });
});

describe("spokenTime", () => {
  const now = new Date("2026-12-22T06:00:00Z");
  it("uses the business's own clock", () => {
    const at = "2026-12-24T12:30:00Z";
    expect(spokenTime(at, "en", "Asia/Kolkata", now)).toMatch(/^Thursday at 6:00\sPM$/u);
    expect(spokenTime(at, "hi", "Asia/Kolkata", now)).toBe("गुरुवार शाम 6 बजे");
    expect(spokenTime(at, "es", "Asia/Kolkata", now)).toMatch(/^jueves a las 6:00/u);
  });
});

describe("callback punctuation", () => {
  const jobs = { en: "Do you do haircuts on Saturday?", hi: "क्या आप शनिवार को काम करते हैं?", es: "¿Hacen cortes el sábado?" };
  const cases = (["en", "hi", "es"] as const).flatMap((lang) =>
    (["accept", "call_back", "decline"] as const).map((decision) => ({ lang, decision })),
  );

  it.each(cases)("ends each sentence once ($lang, $decision)", ({ lang, decision }) => {
    // 9:30 PM is where Spanish writes "p.m." and the sentence adds its own full stop.
    for (const when of ["2026-12-24T16:00:00Z", null]) {
      const input = { profile: profile(), lang, decision, when, job: jobs[lang], now: new Date("2026-12-22T06:00:00Z") };
      const { hello, plan } = callbackOpening(input);
      for (const line of [hello, plan]) expect(line).not.toMatch(/[.?!।]\s*[.।]/u);
      expect(hello.endsWith(jobs[lang])).toBe(true);
    }
  });

  it("says the Spanish time cleanly", () => {
    const input = { profile: profile(), lang: "es", decision: "accept", when: "2026-12-24T16:00:00Z", job: "Puerta", now: new Date("2026-12-22T06:00:00Z") } as const;
    expect(callbackOpening(input).plan).toMatch(/a las 9:30\sp\.m\. ¿Le parece bien\?$/u);
  });
});
