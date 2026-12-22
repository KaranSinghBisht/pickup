"use client";

import type { DecisionKind } from "@pickup/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/features/shell/button";
import { Problem } from "@/features/shell/notice";
import { decide, messageOf } from "@/lib/client-api";
import { dateTime } from "@/lib/format";
import { fromWallClock, nextAt, wallClock } from "@/lib/zoned-time";

const TIME_QUESTIONS = { accept: "When will you come?", call_back: "When will you ring them?" };

/** Shown when the owner isn't in the same time zone as the business. */
function ZoneNote({ timezone }: { timezone: string }) {
  if (wallClock(new Date(), timezone) === wallClock(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone)) return null;
  return <p className="text-sm text-ink-soft">This is the time where your business is. It's {dateTime(new Date().toISOString(), timezone)} there now.</p>;
}

function TimeStep({ kind, timezone, busy, onConfirm, onBack }: {
  kind: "accept" | "call_back"; timezone: string; busy: boolean; onConfirm(when: string): void; onBack(): void;
}) {
  const [value, setValue] = useState(() => nextAt(kind === "accept" ? 9 : 18, timezone, new Date()));
  const date = fromWallClock(value, timezone);
  const valid = date !== null && date.getTime() > Date.now();
  return (
    <div className="space-y-3">
      <label className="block font-semibold" htmlFor="when">{TIME_QUESTIONS[kind]}</label>
      <input id="when" type="datetime-local" className="field max-w-xs" value={value} min={wallClock(new Date(), timezone)} onChange={(event) => setValue(event.target.value)} />
      <ZoneNote timezone={timezone} />
      {!valid && <p className="text-sm font-medium text-urgent">Pick a time that hasn't passed.</p>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={!valid || busy} onClick={() => date && onConfirm(date.toISOString())}>{busy ? "Saving…" : "Tell the customer"}</Button>
        <Button tone="quiet" onClick={onBack} disabled={busy}>Go back</Button>
      </div>
    </div>
  );
}

export function DecisionPanel({ callId, timezone }: { callId: string; timezone: string }) {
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
        <TimeStep kind={choosing} timezone={timezone} busy={busy} onBack={() => setChoosing(null)} onConfirm={(when) => void send(choosing, when)} />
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
