import { LANGUAGES, type CallRecord } from "@pickup/core";
import Link from "next/link";
import { timeOrDay } from "@/lib/format";
import { isUrgent, isWaiting } from "./inbox-numbers";
import { decisionLine } from "./labels";
import { RowMark } from "./row-mark";

/** "page" is the message this page is about. "beside" is only shown next to the list on wide screens. */
export type RowState = "page" | "beside" | null;

const STATES = { page: "bg-carbon-pale", beside: "hover:bg-desk lg:bg-carbon-pale" };

function headline(call: CallRecord): string {
  if (call.summary) return call.summary.headline;
  if (call.status === "live") return "On the phone now";
  if (call.status === "summarising") return "Writing the message…";
  return "Something went wrong, so there's no message";
}

export function CallRow({ call, timezone, state }: { call: CallRecord; timezone: string; state: RowState }) {
  const waiting = isWaiting(call);
  const spoke = call.callerLanguage && `Spoke ${LANGUAGES[call.callerLanguage].label}`;
  return (
    <li className="border-b border-rule last:border-0">
      <Link
        href={`/calls/${call.id}`} aria-current={state === "page" ? "page" : undefined}
        className={`grid grid-cols-[1.75rem_1fr] gap-3 px-5 py-3.5 -outline-offset-3 ${state ? STATES[state] : "hover:bg-desk"}`}
      >
        <span aria-hidden className="pt-0.5"><RowMark call={call} /></span>
        <span className="min-w-0">
          <span className="flex items-baseline justify-between gap-3 text-sm text-ink-soft">
            <span className={waiting ? "font-semibold text-carbon" : ""}>{waiting ? "Waiting for your answer" : spoke}</span>
            <span className="shrink-0">{timeOrDay(call.startedAt, timezone)}</span>
          </span>
          <span lang={call.summary?.lang} className={`line-clamp-2 leading-snug ${waiting ? "font-semibold" : "font-medium"}`}>
            {isUrgent(call) && <span lang="en" className="mr-1.5 rounded-sm bg-urgent px-1.5 text-sm text-white">Urgent</span>}
            {headline(call)}
          </span>
          {call.decision && <span className={`mt-0.5 block text-sm leading-snug ${call.decision.outcome === "agreed" ? "font-medium text-answer-deep" : "text-ink-soft"}`}>{decisionLine(call)}</span>}
        </span>
      </Link>
    </li>
  );
}
