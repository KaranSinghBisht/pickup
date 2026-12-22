import { LANGUAGES, type CallRecord } from "@pickup/core";
import Link from "next/link";
import { dateTime } from "@/lib/format";
import { decisionLine } from "./labels";

function headline(call: CallRecord): string {
  if (call.summary) return call.summary.headline;
  if (call.status === "live") return "On the phone now";
  if (call.status === "summarising") return "Writing the message…";
  return "The caller hung up without leaving a message";
}

export function CallRow({ call, timezone }: { call: CallRecord; timezone: string }) {
  const waiting = call.summary !== null && !call.decision;
  const urgent = call.emergency !== null || call.lead?.urgency === "emergency";
  return (
    <li className="border-b border-rule last:border-0">
      <Link href={`/calls/${call.id}`} className="grid gap-x-6 gap-y-1 rounded-md px-4 py-4 hover:bg-desk sm:grid-cols-[1fr_auto]">
        <span className="min-w-0">
          <span lang={call.summary?.lang} className="flex flex-wrap items-center gap-2 text-lg leading-snug font-semibold">
            {urgent && <span className="rounded-sm bg-urgent px-1.5 text-sm text-white">Urgent</span>}
            {headline(call)}
          </span>
          <span className="block text-ink-soft">
            {decisionLine(call) ?? (waiting ? "Waiting for your answer" : "")}
          </span>
        </span>
        <span className="text-sm text-ink-soft sm:text-right">
          <span className="block">{dateTime(call.startedAt, timezone)}</span>
          {call.callerLanguage && <span className="block">Spoke {LANGUAGES[call.callerLanguage].label}</span>}
        </span>
      </Link>
    </li>
  );
}
