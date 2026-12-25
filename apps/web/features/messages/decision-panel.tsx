"use client";

import type { DecisionKind } from "@pickup/core";
import { Check, Phone, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Problem } from "@/features/shell/notice";
import { TimeStep } from "./time-step";
import { useDecision } from "./use-decision";

export interface DecisionPanelProps {
  callId: string;
  timezone: string;
  hours: string;
  customer: string;
  /** Nobody is rung after a practice call. */
  isPractice: boolean;
}

const CHOICES = [
  { kind: "accept", label: "Take the job", note: "Choose when you'll come", Icon: Check, look: "bg-answer text-white hover:bg-answer-deep", soft: "text-white/90" },
  { kind: "call_back", label: "I'll call them back", note: "Choose when you'll ring", Icon: Phone, look: "bg-carbon-pale text-ink hover:bg-rule", soft: "text-ink-soft" },
  { kind: "decline", label: "Turn it down", note: "They're told politely", Icon: X, look: "border-[1.5px] border-rule bg-white text-ink hover:border-ink-soft", soft: "text-ink-soft" },
] as const;

function Choices({ busy, onChoose }: { busy: boolean; onChoose(kind: DecisionKind): void }) {
  return (
    <div className="grid gap-2">
      {CHOICES.map(({ kind, label, note, Icon, look, soft }) => (
        <button
          key={kind} type="button" disabled={busy} onClick={() => onChoose(kind)}
          className={`grid min-h-14 grid-cols-[1.5rem_1fr] items-center gap-3 rounded-md px-4 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${look}`}
        >
          <Icon aria-hidden className="size-6" />
          <span className="pt-1"><span className="block text-lg leading-tight font-semibold">{label}</span><span className={`block text-sm leading-tight ${soft}`}>{note}</span></span>
        </button>
      ))}
    </div>
  );
}

/** Takes the focus when the owner comes back from choosing a time, because the button they pressed is gone. */
function Question({ note, takesFocus }: { note: string; takesFocus: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (takesFocus) heading.current?.focus(); }, [takesFocus]);
  return (
    <div>
      <h2 ref={heading} tabIndex={-1} className="wide text-2xl leading-tight outline-none">What's your answer?</h2>
      <p className="mt-1 text-ink-soft">{note}</p>
    </div>
  );
}

/** The owner's answer. Pickup passes it on to the customer. */
export function DecisionPanel({ callId, timezone, hours, customer, isPractice }: DecisionPanelProps) {
  const { busy, problem, send } = useDecision(callId);
  const [choosing, setChoosing] = useState<"accept" | "call_back" | null>(null);

  const [cameBack, setCameBack] = useState(false);

  function goBack() {
    setChoosing(null);
    setCameBack(true);
  }

  function choose(kind: DecisionKind) {
    if (kind === "decline") void send(kind, null);
    else setChoosing(kind);
  }

  return (
    <div className="space-y-4">
      {choosing ? (
        <TimeStep kind={choosing} timezone={timezone} hours={hours} busy={busy} onBack={goBack} onConfirm={(when) => void send(choosing, when)} />
      ) : (
        <>
          <Question takesFocus={cameBack} note={isPractice ? `Choose, then hear how Pickup tells ${customer}.` : `Choose, and Pickup calls ${customer} to pass it on.`} />
          <Choices busy={busy} onChoose={choose} />
        </>
      )}
      {problem && <Problem>{problem}</Problem>}
    </div>
  );
}
