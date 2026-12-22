"use client";

import type { DecisionKind } from "@pickup/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { decide, messageOf } from "@/lib/client-api";

/** Sends the owner's answer, then shows the page as it is afterwards. */
export function useDecision(callId: string) {
  const router = useRouter();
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

  return { busy, problem, send };
}
