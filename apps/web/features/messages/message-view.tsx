import { emergencyNumber, LANGUAGES, PHRASES, type Business, type CallRecord } from "@pickup/core";
import { dateTime, duration } from "@/lib/format";
import { Conversation } from "./conversation";
import { DecisionPanel } from "./decision-panel";
import { DecisionStatus } from "./decision-status";
import { isUrgent } from "./inbox-numbers";
import { leadFields, slipTitle } from "./labels";
import { Slip } from "./slip";
import { AgreedStamp } from "./stamp";
import { Timeline } from "./timeline";
import { jobEvents } from "./timeline-events";

const CHANNELS = { phone: "Phone call", browser: "Call from a browser", practice: "Practice call" };

export interface MessageViewProps {
  business: Business;
  call: CallRecord;
  callback: CallRecord | null;
  heading: "h1" | "h2";
}

/** Something here is still happening, so the page should keep re-reading it. */
export function isWorking(call: CallRecord): boolean {
  return call.status === "live" || call.status === "summarising" || call.decision?.status === "calling";
}

function Title({ call, timezone, heading: Heading }: { call: CallRecord; timezone: string; heading: "h1" | "h2" }) {
  const length = duration(call.startedAt, call.endedAt);
  const facts = [
    CHANNELS[call.channel], dateTime(call.startedAt, timezone), length,
    call.callerLanguage && `in ${LANGUAGES[call.callerLanguage].label}`,
  ];
  return (
    <header className="mb-5">
      <Heading className="wide text-title">{call.lead?.callerName ?? call.callerNumber ?? "A caller"}</Heading>
      <p className="mt-1 text-ink-soft">
        {facts.filter(Boolean).join(", ")}
        {call.callerNumber && <>. <a className="font-medium text-carbon underline underline-offset-4" href={`tel:${call.callerNumber}`}>Ring them</a></>}
      </p>
    </header>
  );
}

/** The message itself: a pink slip on its sheet of carbon paper. */
function Paper({ call, timezone }: { call: CallRecord; timezone: string }) {
  if (!call.summary || !call.lead) {
    const text = isWorking(call) ? "The message is still being written." : "Something went wrong on our side, so there's no message. What was said is below.";
    return <p role="status" className="rounded-[3px] bg-slip-pale p-6 text-lg">{text}</p>;
  }
  const { lang, text } = call.summary;
  const agreed = call.decision?.outcome === "agreed" ? call.decision : null;
  return (
    <div className={`relative ${agreed ? "mb-7" : ""}`}>
      <span aria-hidden className="absolute inset-x-1 inset-y-0 origin-bottom-left -rotate-[1.2deg] rounded-[3px] bg-carbon" />
      <Slip
        title={slipTitle(lang)} lang={lang} message={text} isLarge urgent={isUrgent(call)} className="relative"
        fields={leadFields(call.lead, call.callerNumber, lang)}
      >
        {agreed && <><div className="h-8" /><AgreedStamp lang={lang} when={agreed.when} timezone={timezone} /></>}
      </Slip>
    </div>
  );
}

function Answer({ business, call, callback, customer }: Omit<MessageViewProps, "heading"> & { customer: string }) {
  const { timezone, ownerLanguage, country, hours } = business.profile;
  const danger = callback?.emergency ? PHRASES[ownerLanguage].dangerReport[callback.emergency](emergencyNumber(country)) : null;
  return (
    <section aria-label="Your answer" className="space-y-4">
      {danger && (
        <p lang={ownerLanguage} className="rounded-md border-2 border-urgent bg-white px-4 py-3">
          <strong className="block text-urgent">{danger.headline}</strong>{danger.text}
        </p>
      )}
      {call.decision && <DecisionStatus call={call} callback={callback} timezone={timezone} hours={hours} customer={customer} />}
      {!call.decision && call.summary && (
        <div className="rounded-md bg-white p-5 sm:p-6"><DecisionPanel callId={call.id} timezone={timezone} hours={hours} customer={customer} isPractice={call.channel !== "phone"} /></div>
      )}
    </section>
  );
}

/** One message: what they need, your answer, what's happened since, and the whole call. */
export function MessageView({ business, call, callback, heading }: MessageViewProps) {
  const { timezone, ownerLanguage } = business.profile;
  const name = call.lead?.callerName ?? null;
  // Before there is an answer, the slip already says everything the timeline would.
  const hasStory = call.decision !== null || isWorking(call);
  return (
    <article className="mx-auto max-w-5xl wrap-anywhere">
      <Title call={call} timezone={timezone} heading={heading} />
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)]">
        <Paper call={call} timezone={timezone} />
        <div className="space-y-6">
          <Answer business={business} call={call} callback={callback} customer={name ?? "the customer"} />
          {hasStory && <Timeline events={jobEvents(call, callback, timezone)} timezone={timezone} />}
        </div>
      </div>
      <div className="mt-8 space-y-6">
        {callback && <Conversation title="The callback" call={callback} name={name ?? "Customer"} ownerLanguage={ownerLanguage} />}
        <Conversation title={callback ? "The first call" : "The call"} call={call} name={name ?? "Caller"} ownerLanguage={ownerLanguage} />
      </div>
    </article>
  );
}
