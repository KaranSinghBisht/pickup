"use client";

import { PHRASES } from "@pickup/core";
import { useState } from "react";

const OWNER = "Dana";

/** The second line of each is the product's own fixed wording, so the page can't drift from it. */
const CASES = [
  { pick: "It makes up a price", before: "The AI writes", line: "That’ll be around $400.", isStopped: true, after: PHRASES.en.priceDeferral(OWNER), then: "Our code checks every sentence before it’s spoken. $400 isn’t a price Dana gave, so nobody hears it." },
  { pick: "It promises a time", before: "The AI writes", line: "You’re booked for Tuesday at 10.", isStopped: true, after: PHRASES.en.promiseDeferral(OWNER), then: "Only Dana decides when Dana comes. The time goes in the message as a request." },
  { pick: "Someone smells gas", before: "The caller says", line: "I can smell gas in the garage.", isStopped: false, after: PHRASES.en.emergency.gas("911"), then: "The AI doesn’t write this one. The safety line is fixed, and Dana’s message is marked urgent." },
];

export function RuleCheck() {
  const [picked, setPicked] = useState(0);
  const { before, line, isStopped, after, then } = CASES[picked]!;
  return (
    <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[17rem_1fr]">
      <ul className="flex flex-wrap gap-2 lg:flex-col">
        {CASES.map(({ pick }, index) => (
          <li key={pick}>
            <button
              type="button" aria-pressed={index === picked} onClick={() => setPicked(index)}
              className="level min-h-12 rounded-md px-4 text-left text-lg font-semibold text-carbon hover:bg-slip-pale aria-pressed:bg-carbon aria-pressed:text-white lg:w-full"
            >
              {pick}
            </button>
          </li>
        ))}
      </ul>
      <div aria-live="polite" className="min-h-[25rem] sm:min-h-[21rem]"><div key={picked}>
        <p className="font-medium">{before}</p>
        <p className="mt-1 text-statement font-semibold text-ink"><span className={isStopped ? "strike" : ""}>{line}</span></p>
        <p className="mt-8 font-medium">The caller hears</p>
        <p className="wide write-in mt-1 text-statement text-carbon">{after}</p>
        <p className="mt-6 max-w-xl text-lg">{then}</p>
      </div></div>
    </div>
  );
}
