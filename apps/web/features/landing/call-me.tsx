"use client";

import { CallMeRequest } from "@pickup/core";
import { useState, type FormEvent } from "react";
import { Button } from "@/features/shell/button";
import { messageOf, requestCall } from "@/lib/client-api";

/** Asks the demo line to ring the visitor's own phone. */
export function CallMe() {
  const [number, setNumber] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = CallMeRequest.safeParse({ number: number.replace(/[\s().-]/g, "") });
    if (!parsed.success) {
      setStatus({ ok: false, text: "Use the full number with its country code, like +14155550123." });
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      await requestCall(parsed.data.number);
      setStatus({ ok: true, text: "Calling you now." });
    } catch (error) {
      setStatus({ ok: false, text: messageOf(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-6 max-w-md">
      <label htmlFor="call-me" className="mb-1 block font-semibold">Or have it call your phone</label>
      <div className="flex gap-2">
        <input
          id="call-me" type="tel" autoComplete="tel" className="field min-w-0 flex-1" placeholder="+14155550123"
          value={number} onChange={(event) => setNumber(event.target.value)} aria-describedby="call-me-status"
        />
        <Button tone="paper" type="submit" disabled={busy}>{busy ? "Dialling…" : "Call me"}</Button>
      </div>
      <p id="call-me-status" role="status" className={`mt-2 min-h-6 ${status?.ok === false ? "font-semibold text-slip" : ""}`}>
        {status?.text}
      </p>
    </form>
  );
}
