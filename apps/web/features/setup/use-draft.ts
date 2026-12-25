import type { DraftResponse } from "@pickup/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { draftProfile, messageOf } from "@/lib/client-api";

/** Writes up a business from a description. With `first`, it starts as soon as the page opens. */
export function useDraft(first: string | null) {
  const [draft, setDraft] = useState<DraftResponse | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const hasStarted = useRef(false);

  const write = useCallback(async (description: string) => {
    setProblem(null);
    setBusy(true);
    setStartedAt((current) => current ?? Date.now());
    try {
      setDraft(await draftProfile(description));
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (hasStarted.current || first === null || first.length < 8) return;
    hasStarted.current = true;
    void write(first);
  }, [first, write]);

  return { draft, startedAt, busy, problem, write };
}
