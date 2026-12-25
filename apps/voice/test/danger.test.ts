import type { BusinessProfile, CallRecord, EmergencyKind, LanguageCode } from "@pickup/core";
import { describe, expect, it } from "vitest";
import type { CallNotes } from "../src/brain/brain.js";
import { intakePrompt } from "../src/brain/claude/prompt.js";
import { ScriptBrain } from "../src/brain/script/script-brain.js";
import { business, FakeModel, profile, startLine, waitFor } from "./helpers.js";

/** A model that writes the call up and leaves the danger out. */
class ForgetfulModel extends FakeModel {
  override async summarise(owner: BusinessProfile, _call: CallRecord): Promise<CallNotes> {
    return {
      lead: { callerName: "Ravi", job: "stove", area: null, urgency: "flexible", callbackTime: null },
      summary: { lang: owner.ownerLanguage, headline: "Ravi: stove", text: "Ravi wants the stove looked at.", jobForCaller: "your stove" },
      translations: {},
    };
  }
}

const SAID: Record<EmergencyKind, string> = {
  gas: "I smell gas in the kitchen",
  fire: "The stove is on fire",
  injury: "My husband is bleeding badly",
  electric: "The socket is sparking",
  flood: "A burst pipe, water everywhere",
};
/** What the owner has to be able to read at a glance. */
const NAMED: Record<LanguageCode, Record<EmergencyKind, RegExp>> = {
  en: { gas: /gas/i, fire: /fire/i, injury: /hurt/i, electric: /electric/i, flood: /flood/i },
  hi: { gas: /गैस/, fire: /आग/, injury: /चोट/, electric: /बिजली/, flood: /पानी/ },
  es: { gas: /gas/i, fire: /fuego|incendio/i, injury: /herid/i, electric: /eléctric/i, flood: /inundación/i },
};
const cases = (["en", "hi", "es"] as const).flatMap((lang) =>
  (Object.keys(SAID) as EmergencyKind[]).map((danger) => ({ lang, danger })),
);

async function messageAfter(words: string[], ownerLanguage: LanguageCode, brain = new ForgetfulModel([]) as ScriptBrain) {
  const line = await startLine({ brain, business: business({ profile: profile({ ownerLanguage }) }) });
  for (const said of words) await line.say(said);
  await line.session.close();
  await waitFor(async () => (await line.record()).status === "ready");
  const { summary, lead } = await line.record();
  if (!summary) throw new Error("No message was written");
  return { ...summary, urgency: lead?.urgency };
}

describe("the owner's message after danger", () => {
  it.each(cases)("names $danger and the number, whatever the model wrote ($lang)", async ({ lang, danger }) => {
    const { headline, text, urgency } = await messageAfter([SAID[danger]], lang);
    for (const part of [headline, text]) {
      expect(part).toMatch(NAMED[lang][danger]);
      expect(part).toContain("112");
    }
    expect(headline).toContain("Ravi: stove");
    expect(text).toContain("Ravi wants the stove looked at.");
    expect(urgency).toBe("emergency");
  });

  it.each(["en", "hi", "es"] as const)("does the same for the script (%s)", async (lang) => {
    const { headline, text } = await messageAfter(["My tap is leaking", SAID.gas], lang, new ScriptBrain());
    for (const part of [headline, text]) {
      expect(part).toMatch(NAMED[lang].gas);
      expect(part).toContain("112");
    }
  });

  it("names every danger once, however often it was said", async () => {
    const { text } = await messageAfter([SAID.flood, SAID.gas, SAID.gas], "en");
    expect(text).toMatch(NAMED.en.flood);
    expect(text.match(/smell of gas/g)).toHaveLength(1);
  });

  it("answers a second danger, even in the same words as the first", async () => {
    const line = await startLine({ brain: new ForgetfulModel([]) });
    await line.say("I smell gas and now there's a fire");
    await line.say("The gas smell is worse and there's a fire");
    await line.session.close();
    await waitFor(async () => (await line.record()).status === "ready");
    const { rules, summary } = await line.record();
    expect(rules.filter(({ rule }) => rule === "emergency").map(({ reason }) => reason)).toEqual([
      "The caller described danger: gas", "The caller described danger: fire",
    ]);
    expect(summary?.text).toMatch(NAMED.en.gas);
    expect(summary?.text).toMatch(NAMED.en.fire);
  });

  it("tells the model what to say about danger the rules don't recognise", () => {
    const country = (code: "US" | "IN") => profile({ country: code });
    expect(intakePrompt(country("US"), true)).toContain("get to safety and call 911");
    expect(intakePrompt(country("IN"), true)).toContain("get to safety and call 112");
  });

  it("adds nothing when there was none", async () => {
    expect(await messageAfter(["My tap is leaking"], "en")).toMatchObject({
      headline: "Ravi: stove", text: "Ravi wants the stove looked at.", urgency: "flexible",
    });
  });
});
