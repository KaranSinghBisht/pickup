"use client";

import { Check, PhoneCall, X } from "lucide-react";
import { useState } from "react";
import { ANSWER_LINES } from "./answer-lines";

const ANSWERS = [
  { ...ANSWER_LINES.accept, Icon: Check },
  { ...ANSWER_LINES.call_back, Icon: PhoneCall },
  { ...ANSWER_LINES.decline, Icon: X },
];

/** Dana presses one of three buttons; this is what Rosa hears when her phone rings. */
export function Answers() {
  const [picked, setPicked] = useState(0);
  const { spanish, english } = ANSWERS[picked]!;
  return (
    <div>
      <h2 className="wide max-w-[15ch] text-display text-carbon">You press one button. Pickup makes the call.</h2>
      <ul className="mt-8 grid max-w-md gap-2">
        {ANSWERS.map(({ button, Icon }, index) => (
          <li key={button}>
            <button
              type="button" aria-pressed={index === picked} onClick={() => setPicked(index)}
              className="level flex min-h-12 w-full items-center gap-3 rounded-md border-[1.5px] border-rule bg-white px-4 text-left text-lg font-semibold hover:border-ink-soft aria-pressed:border-carbon aria-pressed:bg-carbon aria-pressed:text-white"
            >
              <Icon aria-hidden className="size-5" />{button}
            </button>
          </li>
        ))}
      </ul>
      <div aria-live="polite" className="mt-8 min-h-[12rem] max-w-xl sm:min-h-[9.5rem]"><div key={picked}>
        <p className="text-ink-soft">Rosa picks up and hears</p>
        <p lang="es" className="write-in mt-1 text-2xl leading-snug font-semibold text-carbon">{spanish}</p>
        <p className="mt-2 leading-snug">{english}</p>
      </div></div>
      <p className="mt-4 max-w-xl border-t border-rule pt-4 text-ink-soft">In early access you play the customer, and hear the callback in your browser.</p>
    </div>
  );
}
