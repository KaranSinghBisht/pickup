import { emergencyNumber, PHRASES } from "@pickup/core";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { DecisionPanel } from "@/features/messages/decision-panel";
import { DecisionStatus } from "@/features/messages/decision-status";
import { leadFields, slipTitle } from "@/features/messages/labels";
import { Slip } from "@/features/messages/slip";
import { RulesList, WrittenTranscript } from "@/features/messages/written-transcript";
import { AutoRefresh } from "@/features/shell/auto-refresh";
import { AppHeader } from "@/features/shell/header";
import { dateTime, duration } from "@/lib/format";
import { getBusiness, getCall } from "@/lib/voice-server";

export const metadata: Metadata = { title: "Message" };

const CHANNEL_NOTES = { phone: "", browser: ", called from a browser", practice: ", practice call" };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="mt-10"><h2 className="mb-3 text-xl font-semibold">{title}</h2>{children}</section>;
}

export default async function CallPage({ params }: { params: Promise<{ id: string }> }) {
  const call = await getCall((await params).id);
  const business = call && (await getBusiness(call.businessId));
  if (!call || !business) notFound();
  const callback = call.decision?.callbackCallId ? await getCall(call.decision.callbackCallId) : null;
  const { timezone, ownerName, ownerLanguage, country } = business.profile;
  const working = call.status === "live" || call.status === "summarising" || call.decision?.status === "calling";
  const danger = callback?.emergency ? PHRASES[ownerLanguage].dangerReport[callback.emergency](emergencyNumber(country)) : null;
  const length = duration(call.startedAt, call.endedAt);
  return (
    <>
      <AppHeader current="/calls" />
      <main className="mx-auto max-w-5xl px-5 py-8">
        <Link href="/calls" className="inline-flex min-h-11 items-center font-medium text-carbon underline underline-offset-4">All messages</Link>
        <h1 className="sr-only">{call.summary?.headline ?? "Message"}</h1>
        <p className="mb-4 text-ink-soft">
          {dateTime(call.startedAt, timezone)}{length && `, lasted ${length}`}{CHANNEL_NOTES[call.channel]}
        </p>
        <div className="grid items-start gap-8 md:grid-cols-[1.15fr_1fr]">
          {call.summary && call.lead ? (
            <Slip
              title={slipTitle(call.summary.lang)} lang={call.summary.lang} message={call.summary.text}
              fields={leadFields(call.lead, call.callerNumber, call.summary.lang)}
              urgent={call.emergency !== null || call.lead.urgency === "emergency"}
            />
          ) : (
            <p className="rounded-[3px] bg-slip-pale p-6 text-lg">{working ? "The message is still being written." : "The caller hung up without leaving a message."}</p>
          )}
          <aside aria-label="Your answer">
            {danger && (
              <p lang={ownerLanguage} className="mb-4 rounded-md border-2 border-urgent px-4 py-3">
                <strong className="block text-urgent">{danger.headline}</strong>{danger.text}
              </p>
            )}
            {call.decision ? <DecisionStatus call={call} timezone={timezone} /> : call.summary && <DecisionPanel callId={call.id} timezone={timezone} />}
          </aside>
        </div>
        {callback && <Section title="The callback"><WrittenTranscript call={callback} ownerName={ownerName} /></Section>}
        <Section title="What was said"><WrittenTranscript call={call} ownerName={ownerName} /></Section>
        <Section title="Where the rules stepped in"><RulesList call={call} /></Section>
        {working && <AutoRefresh everyMs={2000} />}
      </main>
    </>
  );
}
