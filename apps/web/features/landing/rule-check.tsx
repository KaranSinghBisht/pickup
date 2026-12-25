"use client";

import { useState } from "react";
import { useTellPhone } from "@/features/phone/signals";
import { RULE_CASES } from "./rule-cases";

export function RuleCheck() {
  const [picked, setPicked] = useState(0);
  const tellPhone = useTellPhone();
  function pickCase(index: number) {
    setPicked(index);
    tellPhone({ stopped: index });
  }
  const { asked, line, heard, why } = RULE_CASES[picked]!;
  return (
    <div className="grid gap-y-10">
      <ul className="flex flex-wrap gap-2">
        {RULE_CASES.map(({ pick }, index) => (
          <li key={pick}>
            <button
              type="button" aria-pressed={index === picked} onClick={() => pickCase(index)}
              className="level min-h-12 rounded-md px-4 text-left text-lg font-semibold text-carbon hover:bg-slip-pale aria-pressed:bg-carbon aria-pressed:text-white"
            >
              {pick}
            </button>
          </li>
        ))}
      </ul>
      <div aria-live="polite" className="min-h-[28rem] sm:min-h-[23rem]"><div key={picked}>
        {asked && <p className="mb-5 text-lg"><span className="font-medium">The caller asks:</span> {asked}</p>}
        <p className="font-medium">{asked ? "The AI writes" : "The caller says"}</p>
        <p className="mt-1 text-statement font-semibold text-ink"><span className={asked ? "strike" : ""}>{line}</span></p>
        <p className="mt-8 font-medium">The caller hears</p>
        <p className="wide write-in mt-1 text-statement text-carbon">{heard}</p>
        <p className="mt-6 max-w-xl text-lg">{why}</p>
      </div></div>
    </div>
  );
}
