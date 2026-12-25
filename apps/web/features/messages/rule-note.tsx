import type { RuleFiring } from "@pickup/core";
import { ShieldCheck } from "lucide-react";
import { RULE_LABELS } from "./labels";

/** The model only writes the words for these two. For the others, `original` is what the caller said. */
export const wroteIt = ({ rule }: RuleFiring) => rule === "price" || rule === "promise";

/** Where plain code overruled the AI, with what it had wanted to say struck out. */
export function RuleNote({ firing }: { firing: RuleFiring }) {
  return (
    <div className="flex gap-3 rounded-[3px] border-l-4 border-urgent bg-white px-4 py-3 shadow-[0_0_0_1.5px_var(--color-rule)]">
      <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-urgent" />
      <div className="min-w-0">
        <p className="font-semibold">{RULE_LABELS[firing.rule]}</p>
        {wroteIt(firing) && (
          <p className="text-ink-soft">The AI was about to say <del className="font-medium text-ink decoration-urgent decoration-2">{firing.original}</del></p>
        )}
        <p className="text-sm text-ink-soft">{firing.reason}</p>
      </div>
    </div>
  );
}
