"use client";

import type { Decision } from "@pickup/core";
import { useState } from "react";
import { Button } from "@/features/shell/button";
import { Problem } from "@/features/shell/notice";
import { DecisionPanel, type DecisionPanelProps } from "./decision-panel";
import { useDecision } from "./use-decision";

/** For a callback that didn't get an answer: ring the customer once more, or tell them something else. */
export function TryAgain({ decision, timePassed, ...panel }: DecisionPanelProps & { decision: Decision; timePassed: boolean }) {
  const { busy, problem, send } = useDecision(panel.callId);
  const [changing, setChanging] = useState(false);
  if (changing) return <DecisionPanel {...panel} />;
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
