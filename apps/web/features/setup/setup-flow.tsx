"use client";

import type { BusinessProfile, DraftResponse } from "@pickup/core";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Problem } from "@/features/shell/notice";
import { createBusiness, draftProfile, messageOf } from "@/lib/client-api";
import { clock } from "@/lib/format";
import { BusinessForm } from "./business-form";
import { DescribeForm } from "./describe-form";

function Timer({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(startedAt);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return <p className="text-ink-soft tabular-nums">{clock(Math.max(0, Math.floor((now - startedAt) / 1000)))} so far</p>;
}

function Assumptions({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="mb-7 rounded-md bg-slip-pale px-5 py-4">
      <h2 className="font-semibold">Check these, you didn't mention them</h2>
      <ul className="mt-1 list-disc pl-5">{items.map((item) => <li key={item}>{item}</li>)}</ul>
    </div>
  );
}

export function SetupFlow({ initialDescription }: { initialDescription: string }) {
  const router = useRouter();
  const [draft, setDraft] = useState<DraftResponse | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const started = useRef(false);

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
    if (started.current || initialDescription.length < 8) return;
    started.current = true;
    void write(initialDescription);
  }, [initialDescription, write]);

  async function save(profile: BusinessProfile) {
    const business = await createBusiness(profile);
    router.push(`/practice/${business.id}`);
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <h1 className="wide text-title">{draft ? "Does this look right?" : "Tell us about your business"}</h1>
        {startedAt !== null && <Timer startedAt={startedAt} />}
      </div>
      {problem && <div className="mb-5"><Problem>{problem}</Problem></div>}
      {draft ? (
        <>
          <Assumptions items={draft.assumptions} />
          <BusinessForm initial={draft.profile} submitLabel="Save and try a call" busyLabel="Saving…" onSave={save} />
        </>
      ) : (
        <DescribeForm initial={initialDescription} busy={busy} onSubmit={(text) => void write(text)} />
      )}
    </>
  );
}
