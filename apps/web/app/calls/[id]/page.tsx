import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Inbox } from "@/features/messages/inbox";
import { isWorking, MessageView } from "@/features/messages/message-view";
import { AutoRefresh } from "@/features/shell/auto-refresh";
import { AppHeader } from "@/features/shell/header";
import { getBusiness, getCall, listCalls } from "@/lib/voice-server";

export const metadata: Metadata = { title: "Message" };

export default async function CallPage({ params }: { params: Promise<{ id: string }> }) {
  const call = await getCall((await params).id);
  const business = call && (await getBusiness(call.businessId));
  if (!call || !business) notFound();
  const callbackId = call.decision?.callbackCallId;
  const [callback, calls] = await Promise.all([callbackId ? getCall(callbackId) : null, listCalls(business.id)]);
  return (
    <>
      <AppHeader current="/calls" business={business.profile.name} lineId={business.id} />
      <main>
        <Inbox business={business} calls={calls.filter(({ kind }) => kind === "inbound")} openId={call.id} phoneShows="message">
          <Link href={`/calls?line=${business.id}`} className="-mt-2 mb-1 inline-flex min-h-11 items-center gap-1 font-medium text-carbon lg:hidden">
            <ChevronLeft aria-hidden className="size-5" />All messages
          </Link>
          <MessageView business={business} call={call} callback={callback} heading="h1" />
        </Inbox>
        {[call, callback, ...calls].some((one) => one && isWorking(one)) && <AutoRefresh everyMs={2000} />}
      </main>
    </>
  );
}
