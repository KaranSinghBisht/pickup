import type { Business, CallRecord } from "@pickup/core";
import type { Metadata } from "next";
import { Inbox } from "@/features/messages/inbox";
import { isWorking, MessageView } from "@/features/messages/message-view";
import { openCall } from "@/features/messages/inbox-numbers";
import { KeepOpen } from "@/features/messages/keep-open";
import { AutoRefresh } from "@/features/shell/auto-refresh";
import { ButtonLink } from "@/features/shell/button";
import { AppHeader } from "@/features/shell/header";
import { chosenLine, LineSwitch } from "@/features/shell/line-switch";
import { getCall, listBusinesses, listCalls } from "@/lib/voice-server";

export const metadata: Metadata = { title: "Messages" };

function Empty({ title, text, href, action }: { title: string; text: string; href: string; action: string }) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-14">
      <div className="max-w-md rounded-[3px] border-2 border-dashed border-slip-line bg-slip-pale p-7">
        <h1 className="wide text-title">{title}</h1>
        <p className="mt-3 mb-6 text-lg">{text}</p>
        <ButtonLink href={href}>{action}</ButtonLink>
      </div>
    </div>
  );
}

/** Wide screens open one message next to the list. */
async function Messages({ business, calls, chosen }: { business: Business; calls: CallRecord[]; chosen: CallRecord }) {
  // The list leaves out what was said, so the open message is read in full.
  const call = (await getCall(chosen.id)) ?? chosen;
  const callback = call.decision?.callbackCallId ? await getCall(call.decision.callbackCallId) : null;
  return (
    <Inbox business={business} calls={calls} openId={call.id} phoneShows="list">
      <MessageView key={call.id} business={business} call={call} callback={callback} heading="h2" />
      <KeepOpen callId={call.id} lineId={business.id} />
    </Inbox>
  );
}

export default async function CallsPage({ searchParams }: { searchParams: Promise<{ open?: string | string[]; line?: string | string[] }> }) {
  const [lines, { open, line }] = await Promise.all([listBusinesses(), searchParams]);
  const business = chosenLine(lines, line);
  const everything = business ? await listCalls(business.id) : [];
  const calls = everything.filter((call) => call.kind === "inbound");
  const chosen = openCall(calls, open);
  return (
    <>
      <AppHeader current="/calls" business={business?.profile.name} lineId={business?.id} />
      {business && <LineSwitch lines={lines} chosen={business.id} path="/calls" />}
      <main>
        {!business && (
          <Empty title="No line yet" text="Describe your business in a sentence and your receptionist is ready to answer." href="/setup" action="Set up my line" />
        )}
        {business && !chosen && (
          <Empty title="No messages yet" text="Every call leaves a message here. Try one yourself to see what you'll get." href={`/practice/${business.id}`} action="Try a call" />
        )}
        {business && chosen && <Messages business={business} calls={calls} chosen={chosen} />}
        {everything.some(isWorking) && <AutoRefresh everyMs={3000} />}
      </main>
    </>
  );
}
