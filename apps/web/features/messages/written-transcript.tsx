import { LANGUAGES, type CallRecord, type Turn } from "@pickup/core";
import { ShieldCheck } from "lucide-react";
import { RULE_LABELS } from "./labels";

function TurnRow({ turn, ownerName }: { turn: Turn; ownerName: string }) {
  return (
    <li className="grid gap-x-4 border-b border-rule py-3 last:border-0 sm:grid-cols-[6rem_1fr]">
      <span className="text-sm text-ink-soft sm:pt-0.5">{turn.who === "agent" ? "Pickup" : "Caller"}</span>
      <div>
        <p lang={turn.lang}>{turn.text}{turn.interrupted && <span className="text-ink-soft"> (cut off by the caller)</span>}</p>
        {turn.translated && <p className="text-carbon">{turn.translated}</p>}
        {turn.source === "rule" && <p className="text-sm text-ink-soft">Fixed wording, so {ownerName}'s rules hold.</p>}
      </div>
    </li>
  );
}

export function WrittenTranscript({ call, ownerName }: { call: CallRecord; ownerName: string }) {
  if (call.transcript.length === 0) return <p className="text-ink-soft">Nothing was said.</p>;
  return (
    <>
      {call.callerLanguage && (
        <p className="mb-2 text-ink-soft">The caller spoke {LANGUAGES[call.callerLanguage].label}.</p>
      )}
      <ol>{call.transcript.map((turn) => <TurnRow key={turn.id} turn={turn} ownerName={ownerName} />)}</ol>
    </>
  );
}

export function RulesList({ call }: { call: CallRecord }) {
  if (call.rules.length === 0) return <p className="text-ink-soft">No rule had to step in on this call.</p>;
  return (
    <ul className="space-y-4">
      {call.rules.map((firing, index) => (
        <li key={index} className="flex gap-3">
          <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-carbon" />
          <div>
            <p className="font-semibold">{RULE_LABELS[firing.rule]}</p>
            {(firing.rule === "price" || firing.rule === "promise") && (
              <p>The AI wrote <q className="line-through decoration-urgent">{firing.original}</q></p>
            )}
            {firing.spoken && <p>The caller heard <q>{firing.spoken}</q></p>}
            <p className="text-sm text-ink-soft">{firing.reason}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
