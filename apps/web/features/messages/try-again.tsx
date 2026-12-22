"use client";

import type { Decision } from "@pickup/core";
import { useState } from "react";
import { Button } from "@/features/shell/button";
import { Problem } from "@/features/shell/notice";
import { DecisionPanel } from "./decision-panel";
import { useDecision } from "./use-decision";

/** For a callback that didn't get an answer: ring the customer once more, or tell them something else. */
export function TryAgain({ callId, decision, timezone, timePassed }: {
  callId: string; decision: Decision; timezone: string; timePassed: boolean;
}) {
  const { busy, problem, send } = useDecision(callId);
  const [changing, setChanging] = useState(false);
  if (changing) return <DecisionPanel callId={callId} timezone={timezone} />;
  return (
    <div className="space-y-3">
      {timePassed && <p className="text-ink-soft">The time you gave has passed, so choose again before we call them.</p>}
      <div className="flex flex-wrap gap-2">
        {!timePassed && (
          <Button tone="answer" disabled={busy} onClick={() => void send(decision.kind, decision.when)}>{busy ? "Calling…" : "Call them again"}</Button>
        )}
        <Button tone={timePassed ? "answer" : "quiet"} disabled={busy} onClick={() => setChanging(true)}>Change your answer</Button>
      </div>
      {problem && <Problem>{problem}</Problem>}
    </div>
  );
}
