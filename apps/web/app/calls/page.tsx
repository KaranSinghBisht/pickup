import type { Metadata } from "next";
import { CallRow } from "@/features/messages/call-row";
import { AutoRefresh } from "@/features/shell/auto-refresh";
import { ButtonLink } from "@/features/shell/button";
import { AppHeader } from "@/features/shell/header";
import { listBusinesses, listCalls } from "@/lib/voice-server";

export const metadata: Metadata = { title: "Messages" };

function Empty({ title, text, href, action }: { title: string; text: string; href: string; action: string }) {
  return (
    <div className="max-w-md py-6">
      <h1 className="wide text-title">{title}</h1>
      <p className="mt-3 mb-6 text-lg">{text}</p>
      <ButtonLink href={href}>{action}</ButtonLink>
    </div>
  );
}

export default async function CallsPage() {
  const business = (await listBusinesses()).at(-1);
  const calls = business ? (await listCalls(business.id)).filter((call) => call.kind === "inbound") : [];
  const busy = calls.some((call) => call.status === "live" || call.status === "summarising" || call.decision?.status === "calling");
  return (
    <>
      <AppHeader current="/calls" />
      <main className="mx-auto max-w-4xl px-5 py-10">
        {!business && (
          <Empty title="No line yet" text="Describe your business in a sentence and your receptionist is ready to answer." href="/setup" action="Set up my line" />
        )}
        {business && calls.length === 0 && (
          <Empty title="No messages yet" text="Every call leaves a message here. Try one yourself to see what you'll get." href={`/practice/${business.id}`} action="Try a call" />
        )}
        {business && calls.length > 0 && (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h1 className="wide text-title">Messages</h1>
              <ButtonLink tone="quiet" href={`/practice/${business.id}`}>Try a call</ButtonLink>
            </div>
            <ul className="-mx-4">{calls.map((call) => <CallRow key={call.id} call={call} timezone={business.profile.timezone} />)}</ul>
          </>
        )}
        {busy && <AutoRefresh everyMs={3000} />}
      </main>
    </>
  );
}
