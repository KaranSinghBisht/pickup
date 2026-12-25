import type { CallRecord } from "@pickup/core";
import { Check, Phone, PhoneMissed } from "lucide-react";
import { isWaiting } from "./inbox-numbers";

const CIRCLE = "grid size-7 place-items-center rounded-full";

/** Where a message stands, at a glance: a pink slip is waiting, a tick has been agreed. */
export function RowMark({ call }: { call: CallRecord }) {
  const { decision, status } = call;
  if (status === "live" || status === "summarising" || decision?.status === "calling") {
    return <span className={`${CIRCLE} bg-carbon text-white`}><Phone className="ringing size-4" /></span>;
  }
  if (decision?.outcome === "agreed") return <span className={`${CIRCLE} bg-answer text-white`}><Check className="size-4" strokeWidth={3} /></span>;
  if (decision?.status === "failed" || decision?.outcome === "cannot_make_it") {
    return <span className={`${CIRCLE} border-[1.5px] border-urgent text-urgent`}><PhoneMissed className="size-4" /></span>;
  }
  const paper = isWaiting(call) ? "border-slip-line bg-slip" : "border-rule bg-white";
  const ink = isWaiting(call) ? "bg-carbon" : "bg-rule";
  return (
    <span className={`mx-0.5 flex h-7 w-6 flex-col justify-center gap-1 rounded-[2px] border px-1 ${paper}`}>
      <span className={`h-0.5 ${ink}`} /><span className={`h-0.5 ${ink}`} /><span className={`h-0.5 w-2/3 ${ink}`} />
    </span>
  );
}
