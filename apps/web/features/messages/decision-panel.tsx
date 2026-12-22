"use client";

import type { DecisionKind } from "@pickup/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/features/shell/button";
import { Problem } from "@/features/shell/notice";
import { decide, messageOf } from "@/lib/client-api";

const TIME_QUESTIONS = { accept: "When will you come?", call_back: "When will you ring them?" };

function toLocalInput(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

/** The next time the clock reads this hour. */
function nextAt(hour: number): Date {
  const date = new Date();
  date.setHours(hour, 0, 0, 0);
  if (date.getTime() <= Date.now()) date.setDate(date.getDate() + 1);
  return date;
}

function TimeStep({ kind, busy, onConfirm, onBack }: {
  kind: "accept" | "call_back"; busy: boolean; onConfirm(when: string): void; onBack(): void;
}) {
  const [value, setValue] = useState(() => toLocalInput(nextAt(kind === "accept" ? 9 : 18)));
  const date = new Date(value);
  const valid = !Number.isNaN(date.getTime()) && date.getTime() > Date.now();
  return (
    <div className="space-y-3">
      <label className="block font-semibold" htmlFor="when">{TIME_QUESTIONS[kind]}</label>
      <input id="when" type="datetime-local" className="field max-w-xs" value={value} min={toLocalInput(new Date())} onChange={(event) => setValue(event.target.value)} />
      {!valid && <p className="text-sm font-medium text-urgent">Pick a time that hasn't passed.</p>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={!valid || busy} onClick={() => onConfirm(date.toISOString())}>{busy ? "Saving…" : "Tell the customer"}</Button>
        <Button tone="quiet" onClick={onBack} disabled={busy}>Go back</Button>
      </div>
    </div>
  );
}

export function DecisionPanel({ callId }: { callId: string }) {
  const router = useRouter();
  const [choosing, setChoosing] = useState<"accept" | "call_back" | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function send(kind: DecisionKind, when: string | null) {
    setBusy(true);
    setProblem(null);
    try {
      await decide(callId, { kind, when });
      router.refresh();
    } catch (error) {
      setProblem(messageOf(error));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {choosing ? (
        <TimeStep kind={choosing} busy={busy} onBack={() => setChoosing(null)} onConfirm={(when) => void send(choosing, when)} />
      ) : (
        <>
          <p>Choose, and Pickup calls the customer to tell them.</p>
          <div className="flex flex-wrap gap-2">
            <Button tone="answer" onClick={() => setChoosing("accept")}>Take the job</Button>
            <Button onClick={() => setChoosing("call_back")}>I'll call them back</Button>
            <Button tone="quiet" disabled={busy} onClick={() => void send("decline", null)}>Turn it down</Button>
          </div>
        </>
      )}
      {problem && <Problem>{problem}</Problem>}
    </div>
  );
}
