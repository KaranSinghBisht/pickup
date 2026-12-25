import type { Business, CallRecord } from "@pickup/core";
import { Phone } from "lucide-react";
import type { ReactNode } from "react";
import { ButtonLink } from "@/features/shell/button";
import { CallRow, type RowState } from "./call-row";
import { Numbers } from "./numbers";

interface InboxProps {
  business: Business;
  calls: CallRecord[];
  /** The message shown beside the list. */
  openId: string | null;
  /** On a phone there's only room for one of the two. */
  phoneShows: "list" | "message";
  children: ReactNode;
}

/** The list of messages with one of them open next to it. */
export function Inbox({ business, calls, openId, phoneShows, children }: InboxProps) {
  const Heading = phoneShows === "list" ? "h1" : "h2";
  const openState: RowState = phoneShows === "list" ? "beside" : "page";
  return (
    <div className="lg:grid lg:min-h-[calc(100dvh-3.75rem)] lg:grid-cols-[21rem_minmax(0,1fr)] xl:grid-cols-[23rem_minmax(0,1fr)]">
      <aside aria-label="All messages" className={`bg-white lg:sticky lg:top-0 lg:block lg:max-h-dvh lg:self-stretch lg:overflow-y-auto lg:border-r lg:border-rule ${phoneShows === "message" ? "hidden" : ""}`}>
        <div className="space-y-4 px-5 pt-6 pb-4">
          <div className="flex items-center justify-between gap-3">
            <Heading className="wide text-2xl leading-none">Messages</Heading>
            <ButtonLink tone="quiet" className="px-3.5!" href={`/practice/${business.id}`}><Phone aria-hidden className="size-4" />Try a call</ButtonLink>
          </div>
          <Numbers calls={calls} />
        </div>
        <ul className="border-t border-rule">
          {calls.map((call) => (
            <CallRow key={call.id} call={call} timezone={business.profile.timezone} state={call.id === openId ? openState : null} />
          ))}
        </ul>
      </aside>
      <div className={`min-w-0 bg-desk px-4 py-5 sm:px-6 lg:px-8 lg:py-7 ${phoneShows === "list" ? "hidden lg:block" : ""}`}>{children}</div>
    </div>
  );
}
