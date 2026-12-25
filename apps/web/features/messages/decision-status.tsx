import type { CallRecord, Decision } from "@pickup/core";
import { Phone } from "lucide-react";
import { ButtonLink } from "@/features/shell/button";
import { clockTime, longDay } from "@/lib/format";
import { AgreedCard } from "./agreed-card";
import { CustomerWords } from "./customer-words";
import { OUTCOMES, PLANS } from "./labels";
import { TryAgain } from "./try-again";

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function progress({ status, outcome }: Decision, customer: string): string {
  if (status === "calling") return `Pickup is telling ${customer} now.`;
  if (outcome === "maybe_recording") return `${OUTCOMES[outcome]}. The callback is written out below.`;
  if (outcome) return `${OUTCOMES[outcome]}.`;
  if (status === "failed") return "The callback didn't go through.";
  return sentence(`${customer} hasn't been told yet.`);
}

/** Playing the customer, for calls nobody can ring back. */
function Rehearse({ call }: { call: CallRecord }) {
  return (
    <div className="border-t border-rule pt-4">
      <p className="mb-3 text-ink-soft">This was a practice call, so there's no one to ring. Play the customer and hear what Pickup tells them.</p>
      <ButtonLink tone="answer" className="w-full" href={`/practice/${call.businessId}?callback=${call.id}`}>
        <Phone aria-hidden className="size-5" />Hear the callback
      </ButtonLink>
    </div>
  );
}

interface DecisionStatusProps {
  call: CallRecord;
  callback: CallRecord | null;
  timezone: string;
  hours: string;
  customer: string;
}

/** Where the owner's answer stands, and what the customer said to it. */
export function DecisionStatus({ call, callback, timezone, hours, customer }: DecisionStatusProps) {
  const { decision } = call;
  if (!decision) return null;
  if (decision.outcome === "agreed") return <AgreedCard call={call} decision={decision} callback={callback} timezone={timezone} customer={customer} />;
  const isPractice = call.channel !== "phone";
  const hasTrouble = decision.status === "failed" || decision.outcome === "cannot_make_it";
  const timePassed = decision.when !== null && Date.parse(decision.when) <= Date.now();
  return (
    <div className="space-y-4 rounded-md bg-white p-5 sm:p-6">
      <div>
        <h2 className="wide text-2xl leading-tight">{PLANS[decision.kind]}</h2>
        {decision.when && <p className="mt-1 text-lg"><time dateTime={decision.when}>{longDay(decision.when, timezone)}, {clockTime(decision.when, timezone)}</time></p>}
      </div>
      <p role="status" className={`flex items-center gap-2.5 font-semibold ${hasTrouble ? "text-urgent" : ""}`}>
        {decision.status === "calling" && <Phone aria-hidden className="ringing size-5 shrink-0 text-carbon" />}
        {progress(decision, customer)}
      </p>
      {decision.outcome && callback?.channel === "practice" && <p className="text-sm text-ink-soft">This was a practice callback. No phone rang.</p>}
      {decision.status !== "calling" && <CustomerWords call={call} callback={callback} className="border-l-4 border-slip-line pl-4" soft="text-ink-soft" />}
      {!isPractice && decision.status === "failed" && (
        <TryAgain key={decision.decidedAt} callId={call.id} decision={decision} timezone={timezone} timePassed={timePassed} hours={hours} customer={customer} isPractice={false} />
      )}
      {isPractice && (decision.status === "waiting" || decision.status === "failed") && <Rehearse call={call} />}
    </div>
  );
}
