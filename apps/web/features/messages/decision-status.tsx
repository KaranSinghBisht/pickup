import type { CallRecord } from "@pickup/core";
import { ButtonLink } from "@/features/shell/button";
import { dateTime } from "@/lib/format";
import { decisionLine } from "./labels";
import { TryAgain } from "./try-again";

/** Where the owner's answer stands, and what the customer said to it. */
export function DecisionStatus({ call, timezone }: { call: CallRecord; timezone: string }) {
  const { decision } = call;
  if (!decision) return null;
  const canRehearse = decision.status === "waiting" || decision.status === "failed";
  const isPractice = call.channel !== "phone";
  const timePassed = decision.when !== null && Date.parse(decision.when) <= Date.now();
  return (
    <div className="space-y-3">
      <p className="text-lg font-semibold">{decisionLine(call)}</p>
      {decision.when && <p>{decision.kind === "accept" ? "Visit" : "Your call"}: {dateTime(decision.when, timezone)}</p>}
      {decision.customerReply && <p>They said <q lang={call.callerLanguage ?? undefined}>{decision.customerReply}</q></p>}
      {!isPractice && decision.status === "failed" && (
        <TryAgain key={decision.decidedAt} callId={call.id} decision={decision} timezone={timezone} timePassed={timePassed} />
      )}
      {canRehearse && (
        <>
          <p className="text-ink-soft">
            {isPractice ? "This was a practice call, so there's no one to ring. Play the customer and hear the callback." : "You can hear what the customer will be told."}
          </p>
          <ButtonLink tone={isPractice ? "answer" : "quiet"} href={`/practice/${call.businessId}?callback=${call.id}`}>Hear the callback</ButtonLink>
        </>
      )}
    </div>
  );
}
