import { PHRASES } from "@pickup/core";

const OWNER = "Dana";

export interface RuleCase {
  pick: string;
  /** What the caller said just before, on the phone's screen. Null when the caller's own words set the rule off. */
  asked: string | null;
  line: string;
  heard: string;
  /** Why it was stopped, in a few words for the phone and in full for the page. */
  tag: string;
  why: string;
}

/** What the caller hears is the product's own fixed wording, so the page and the phone can't drift from it. */
export const RULE_CASES: readonly RuleCase[] = [
  {
    pick: "It makes up a price", asked: "How much to fix the leak?", line: "That’ll be around $400.", heard: PHRASES.en.priceDeferral(OWNER),
    tag: "Not a price you gave", why: "Our code checks every sentence before it’s spoken. $400 isn’t a price Dana gave, so nobody hears it.",
  },
  {
    pick: "It promises a time", asked: "Can someone come Tuesday?", line: "You’re booked for Tuesday at 10.", heard: PHRASES.en.promiseDeferral(OWNER),
    tag: "Only you decide when", why: "Only Dana decides when Dana comes. The time goes in the message as a request.",
  },
  {
    pick: "Someone smells gas", asked: null, line: "I can smell gas in the garage.", heard: PHRASES.en.emergency.gas("911"),
    tag: "A fixed safety line", why: "The AI doesn’t write this one. The safety line is fixed, and Dana’s message is marked urgent.",
  },
];
