import { Check, Phone, ShieldCheck, X } from "lucide-react";
import { clockTime, dateTime, longDay } from "@/lib/format";
import type { EventState, JobEvent } from "./timeline-events";

const DOTS: Record<EventState, string> = {
  done: "bg-carbon text-white",
  good: "bg-answer text-white",
  bad: "bg-urgent text-white",
  danger: "bg-urgent text-white",
  now: "bg-carbon text-white",
  next: "border-2 border-dashed border-ink-soft bg-white",
};

function Dot({ state }: { state: EventState }) {
  return (
    <span aria-hidden className={`relative z-10 grid size-6 place-items-center rounded-full ${DOTS[state]}`}>
      {(state === "done" || state === "good") && <Check className="size-3.5" strokeWidth={3} />}
      {state === "bad" && <X className="size-3.5" strokeWidth={3} />}
      {state === "danger" && <ShieldCheck className="size-3.5" />}
      {state === "now" && <Phone className="ringing size-3.5" />}
    </span>
  );
}

const TONES: Partial<Record<EventState, string>> = { good: "text-answer", bad: "text-urgent", danger: "text-urgent", next: "text-ink-soft" };

/** The time alone, or with its day when that isn't the day everything started. */
function when(at: string, events: JobEvent[], timezone: string): string {
  const first = events.find((event) => event.at)?.at ?? at;
  return longDay(at, timezone) === longDay(first, timezone) ? clockTime(at, timezone) : dateTime(at, timezone);
}

/** What has happened to this job, in order. */
export function Timeline({ events, timezone }: { events: JobEvent[]; timezone: string }) {
  return (
    <ol aria-label="What has happened so far">
      {events.map((event, index) => (
        <li key={event.title} className="relative grid grid-cols-[1.5rem_1fr_auto] gap-x-3 pb-3.5 last:pb-0">
          {index < events.length - 1 && <span aria-hidden className="absolute top-3 bottom-[-0.75rem] left-[0.6875rem] w-0.5 bg-rule" />}
          <Dot state={event.state} />
          <div className="min-w-0">
            <p className={`leading-6 font-semibold ${TONES[event.state] ?? ""}`}>{event.title}</p>
            {event.detail && <p className="text-sm text-ink-soft">{event.detail}</p>}
          </div>
          {event.at && <time dateTime={event.at} className="text-sm leading-6 text-ink-soft">{when(event.at, events, timezone)}</time>}
        </li>
      ))}
    </ol>
  );
}
