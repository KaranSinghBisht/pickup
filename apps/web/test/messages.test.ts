import { CallRecord } from "@pickup/core";
import { describe, expect, it } from "vitest";
import { callShape } from "../features/messages/call-shape";
import { inboxNumbers, openCall, practiceNote } from "../features/messages/inbox-numbers";
import { rulesByTurn } from "../features/messages/rule-places";
import { jobEvents } from "../features/messages/timeline-events";
import { moveToDay, openDays, openTimes } from "../features/messages/visit-times";

const AUSTIN = "America/Chicago";
const at = (second: number) => new Date(Date.parse("2026-12-25T16:00:00Z") + second * 1000).toISOString();

function turn(id: string, who: "caller" | "agent", second: number, text: string) {
  return { id, who, text, lang: "es", at: at(second), source: who === "caller" ? "caller" : "model" };
}

function call(changes: object = {}): CallRecord {
  return CallRecord.parse({
    id: "a", businessId: "b", kind: "inbound", channel: "phone", parentCallId: null, visitorId: null, twilioCallSid: null,
    callerNumber: null, callerLanguage: "es", startedAt: at(0), endedAt: at(60), status: "ready", endReason: "completed", brain: "claude",
    transcript: [], rules: [], emergency: null, decision: null, replyMs: [],
    lead: { callerName: "Rosa Medina", job: "Leak", area: null, urgency: "soon", callbackTime: null },
    summary: { lang: "en", headline: "Leak", text: "A leak.", jobForCaller: "la fuga" }, ...changes,
  });
}

const decision = (changes: object = {}) => ({
  kind: "accept", decidedAt: at(100), when: at(90_000), status: "done", outcome: "agreed", customerReply: "Sí", callbackCallId: "c", ...changes,
});

describe("the numbers above the list", () => {
  it("counts only what the calls say", () => {
    const calls = [call(), call({ decision: decision() }), call({ decision: decision({ kind: "decline", outcome: "acknowledged" }), callerLanguage: "en" }), call({ status: "live", summary: null })];
    expect(inboxNumbers(calls)).toEqual({ answered: 4, waiting: 1, agreed: 1, languages: ["es", "en"], practice: 0 });
  });

  it("doesn't call it a job when the customer only agreed to be rung", () => {
    expect(inboxNumbers([call({ decision: decision({ kind: "call_back" }) })]).agreed).toBe(0);
  });

  it("says which calls were practice", () => {
    const practice = call({ channel: "practice" });
    expect(practiceNote(inboxNumbers([call()]))).toBeNull();
    expect(practiceNote(inboxNumbers([practice]))).toBe("This is a practice call.");
    expect(practiceNote(inboxNumbers([practice, practice]))).toBe("These are all practice calls.");
    expect(practiceNote(inboxNumbers([practice, call()]))).toBe("One of these is a practice call.");
  });
});

describe("the message beside the list", () => {
  const [first, second] = [call({ id: "first" }), call({ id: "second" })];

  it("is the first one still waiting", () => {
    expect(openCall([call({ id: "done", decision: decision() }), first, second])?.id).toBe("first");
    expect(openCall([])).toBeUndefined();
  });

  it("stays the same after it's answered, instead of becoming another customer's", () => {
    expect(openCall([first, call({ id: "second", decision: decision() })], "second")?.id).toBe("second");
  });

  it("ignores an address that isn't one of this owner's calls", () => {
    expect(openCall([first, second], "someone-else")?.id).toBe("first");
  });
});

describe("the times on offer", () => {
  const morning = new Date("2026-12-25T16:30:00Z"); // 10:30 AM in Austin
  const night = new Date("2026-12-26T02:00:00Z"); // 8 PM in Austin, still the 25th

  it("leaves out the hours that have passed today", () => {
    expect(openTimes("2026-12-25", AUSTIN, morning).map(({ value }) => value).slice(0, 2)).toEqual(["11:00", "12:00"]);
    expect(openTimes("2026-12-26", AUSTIN, morning)[0]).toEqual({ value: "08:00", label: "8 AM" });
  });

  it("starts tomorrow once today has nothing left", () => {
    expect(openDays(AUSTIN, morning)[0]).toEqual({ value: "2026-12-25", label: "Today", number: "25" });
    expect(openDays(AUSTIN, night)[0]).toEqual({ value: "2026-12-26", label: "Tomorrow", number: "26" });
    expect(openDays(AUSTIN, night)).toHaveLength(6);
  });

  it("keeps the time when the day changes, unless it has passed", () => {
    expect(moveToDay("2026-12-26T14:30", "2026-12-28", AUSTIN, morning)).toBe("2026-12-28T14:30");
    expect(moveToDay("2026-12-26T09:00", "2026-12-25", AUSTIN, morning)).toBe("2026-12-25T11:00");
  });

  it("copes with an emptied date box", () => {
    expect(openTimes("", AUSTIN, morning)).toEqual([]);
    expect(moveToDay("", "2026-12-28", AUSTIN, morning)).toBe("2026-12-28T08:00");
  });
});

describe("where a rule is shown", () => {
  const firing = (spoken: string, second: number) => ({ rule: "price", at: at(second), original: "$200", spoken, reason: "Not a price you gave" });

  it("goes with the nearest reply that holds its words", () => {
    const transcript = [turn("t1", "agent", 5, "Dana will confirm."), turn("t2", "caller", 20, "And the tap?"), turn("t3", "agent", 22, "Dana will confirm. Where are you?")];
    const places = rulesByTurn(call({ transcript, rules: [firing("Dana will confirm.", 21.9)] }));
    expect([...places.keys()]).toEqual(["t3"]);
  });

  it("finds a cut-off reply that was saved just after its rule", () => {
    const transcript = [turn("t1", "caller", 20, "How much?"), turn("t2", "agent", 21.001, "Dana will")];
    expect([...rulesByTurn(call({ transcript, rules: [firing("Dana will confirm.", 21)] })).keys()]).toEqual(["t2"]);
  });

  it("falls back to what was said just before, so no rule is ever hidden", () => {
    const transcript = [turn("t1", "agent", 5, "Hola"), turn("t2", "caller", 20, "¿Cuánto?")];
    expect([...rulesByTurn(call({ transcript, rules: [firing("", 21)] })).keys()]).toEqual(["t2"]);
  });
});

describe("the shape of the call", () => {
  it("draws one mark for each word, in order and inside the call", () => {
    const shape = callShape(call({ transcript: [turn("t1", "agent", 0, "Hola, ¿en qué ayudo?"), turn("t2", "caller", 30, "Una fuga"), turn("t3", "agent", 31, "Entiendo")] }));
    expect(shape?.seconds).toBe(60);
    expect(shape?.turns.map(({ marks }) => marks.length)).toEqual([4, 2, 1]);
    const caller = shape?.turns[1]?.marks.map(({ x }) => x) ?? [];
    expect(Math.max(...caller)).toBeLessThanOrEqual(50);
    expect(shape?.turns.flatMap(({ marks }) => marks).every(({ x }) => x >= 0 && x <= 100)).toBe(true);
  });

  it("never has both sides talking at once when the words don't fit the time", () => {
    const shape = callShape(call({ transcript: [turn("t1", "agent", 0, "uno dos tres cuatro cinco seis siete ocho"), turn("t2", "caller", 2, "nueve diez once"), turn("t3", "agent", 3, "doce")] }));
    const [pickup = [], caller = []] = shape?.turns.map(({ marks }) => marks.map(({ x }) => x)) ?? [];
    expect(Math.max(...pickup)).toBeLessThan(Math.min(...caller));
  });

  it("leaves a silence empty when Pickup speaks again after waiting", () => {
    const shape = callShape(call({ transcript: [turn("t1", "agent", 0, "Hola"), turn("t2", "agent", 0.2, "También en español"), turn("t3", "agent", 30, "¿Sigue ahí?")] }));
    expect(shape?.turns[1]?.marks.every(({ x }) => x < 5)).toBe(true);
    expect(shape?.turns[2]?.marks.every(({ x }) => x >= 50)).toBe(true);
  });

  it("draws nothing when there's nothing to compare", () => {
    expect(callShape(call())).toBeNull();
  });
});

describe("the story of a job", () => {
  const titles = (record: CallRecord, callback: CallRecord | null = null) => jobEvents(record, callback, AUSTIN).map(({ title }) => title);

  it("runs from the call to the customer's yes", () => {
    const callback = call({ id: "c", kind: "callback", startedAt: at(120), endedAt: at(150) });
    expect(titles(call({ decision: decision() }), callback)).toEqual([
      "Rosa Medina called", "Pickup wrote your message", "You took the job", "Pickup called them back", "The customer agreed",
    ]);
  });

  it("doesn't say a practice callback rang anyone", () => {
    const callback = call({ id: "c", kind: "callback", channel: "practice" });
    expect(titles(call({ decision: decision() }), callback)).toContain("You practised the callback");
  });

  it("ends with what's next while the owner or the customer hasn't answered", () => {
    expect(titles(call()).at(-1)).toBe("Waiting for your answer");
    expect(titles(call({ decision: decision({ status: "waiting", outcome: null }) })).at(-1)).toBe("Rosa Medina hasn't been told yet");
  });
});
