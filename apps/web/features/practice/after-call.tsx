"use client";

import type { CallRecord } from "@pickup/core";
import { useEffect, useState } from "react";
import { leadFields, slipTitle } from "@/features/messages/labels";
import { Slip } from "@/features/messages/slip";
import { Problem } from "@/features/shell/notice";
import { fetchCall, messageOf } from "@/lib/client-api";

const POLL_MS = 900;
const GIVE_UP_AFTER = 45;
/** A phone changing networks loses a request or two. */
const MISSES_ALLOWED = 5;

function useFinishedCall(callId: string) {
  const [call, setCall] = useState<CallRecord | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    let tries = 0;
    let misses = 0;
    let timer = 0;
    async function poll() {
      try {
        const latest = await fetchCall(callId);
        if (cancelled) return;
        misses = 0;
        if (latest.status === "ready" || latest.status === "failed") { setCall(latest); return; }
      } catch (error) {
        misses += 1;
        if (cancelled) return;
        if (misses > MISSES_ALLOWED) { setProblem(messageOf(error)); return; }
      }
      tries += 1;
      if (tries >= GIVE_UP_AFTER) setProblem("The message is taking longer than usual. Check Messages in a minute.");
      else timer = window.setTimeout(() => void poll(), POLL_MS);
    }
    void poll();
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [callId]);
  return { call, problem };
}

/** The message the owner gets, shown as soon as the summary is written. */
export function AfterCall({ callId, ownerName }: { callId: string; ownerName: string }) {
  const { call, problem } = useFinishedCall(callId);
  if (problem) return <Problem>{problem}</Problem>;
  if (!call) return <p role="status" className="text-xl font-medium">Writing the message for {ownerName}…</p>;
  if (!call.summary || !call.lead) return <p>The call ended before there was anything to pass on.</p>;
  const lang = call.summary.lang;
  return (
    <Slip
      title={slipTitle(lang)} lang={lang} animate
      fields={leadFields(call.lead, call.callerNumber, lang)}
      message={call.summary.text}
      urgent={call.emergency !== null || call.lead.urgency === "emergency"}
    />
  );
}
