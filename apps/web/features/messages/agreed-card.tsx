import type { CallRecord, Decision } from "@pickup/core";
import { Check } from "lucide-react";
import { clockTime, longDay } from "@/lib/format";
import { OUTCOMES } from "./labels";
import { CustomerWords } from "./customer-words";

/** The payoff: the job is on, and here is when. */
export function AgreedCard({ call, decision, callback, timezone, customer }: {
  call: CallRecord; decision: Decision; callback: CallRecord | null; timezone: string; customer: string;
}) {
  return (
    <div className="on-carbon rounded-md bg-answer px-6 pt-5 pb-6 text-white">
      <h2 className="flex items-center gap-2.5 text-xl font-semibold">
        <span aria-hidden className="grid size-7 place-items-center rounded-full bg-white text-answer"><Check className="size-5" strokeWidth={3} /></span>
        {OUTCOMES.agreed}
      </h2>
      {decision.when && (
        <p className="mt-5">
          <span className="mb-2 block text-white/90">You're {decision.kind === "accept" ? "visiting" : "ringing"} {customer}</span>
          <time dateTime={decision.when}>
            <span className="wide block text-title text-balance">{longDay(decision.when, timezone)}</span>
            <span className="wide block text-title">{clockTime(decision.when, timezone)}</span>
          </time>
        </p>
      )}
      <CustomerWords call={call} callback={callback} className="mt-5 border-t border-white/35 pt-4" soft="text-white/90" />
      {callback?.channel === "practice" && <p className="mt-4 text-sm text-white/90">This was a practice callback. No phone rang.</p>}
    </div>
  );
}
