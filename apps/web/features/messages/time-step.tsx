"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/features/shell/button";
import { dateTime } from "@/lib/format";
import { fromWallClock, nextAt, wallClock } from "@/lib/zoned-time";
import { ChoiceChips } from "./choice-chips";
import { moveToDay, openDays, openTimes } from "./visit-times";

const WORDS = {
  accept: { question: "When will you come?", chosen: "You'll come", hour: 9 },
  call_back: { question: "When will you ring them?", chosen: "You'll ring", hour: 18 },
};

/** Shown when the owner isn't in the same time zone as the business. */
function ZoneNote({ timezone }: { timezone: string }) {
  if (wallClock(new Date(), timezone) === wallClock(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone)) return null;
  return <p className="text-sm text-ink-soft">Times are where your business is. It's {dateTime(new Date().toISOString(), timezone)} there now.</p>;
}

function ExactTime({ value, timezone, onChange }: { value: string; timezone: string; onChange(value: string): void }) {
  return (
    <details>
      <summary className="inline-flex min-h-8 items-center font-medium text-carbon underline underline-offset-4">Another day or time</summary>
      <label className="mt-1.5 mb-1 block text-sm text-ink-soft" htmlFor="when">Exact day and time</label>
      <input id="when" type="datetime-local" className="field" value={value} min={wallClock(new Date(), timezone)} onChange={(event) => onChange(event.target.value)} />
    </details>
  );
}

interface TimeStepProps {
  kind: "accept" | "call_back";
  timezone: string;
  /** The owner's opening hours in their own words, as a reminder. */
  hours: string;
  busy: boolean;
  onConfirm(when: string): void;
  onBack(): void;
}

export function TimeStep({ kind, timezone, hours, busy, onConfirm, onBack }: TimeStepProps) {
  const words = WORDS[kind];
  const [value, setValue] = useState(() => nextAt(words.hour, timezone, new Date()));
  const question = useRef<HTMLHeadingElement>(null);
  useEffect(() => question.current?.focus(), []);
  const now = new Date();
  const [day = "", time = ""] = value.split("T");
  const days = openDays(timezone, now);
  const times = openTimes(day, timezone, now);
  const date = fromWallClock(value, timezone);
  const valid = date !== null && date.getTime() > now.getTime();
  const problem = value && !date ? "The clocks skip that time. Pick another one." : "Pick a time that hasn't passed.";
  return (
    <div className="space-y-4">
      <h3 ref={question} tabIndex={-1} className="wide text-2xl leading-tight outline-none">{words.question}</h3>
      <ChoiceChips legend="Day" name="day" className="grid-cols-3" choices={days} selected={day} onSelect={(next) => setValue(moveToDay(value, next, timezone, now))} />
      {times.length > 0 && <ChoiceChips legend="Time" name="time" className="grid-cols-4" choices={times} selected={time} onSelect={(next) => setValue(`${day}T${next}`)} />}
      {hours && <p className="text-sm text-ink-soft">Your hours: {hours}</p>}
      <ExactTime value={value} timezone={timezone} onChange={setValue} />
      <ZoneNote timezone={timezone} />
      <div className="border-t border-rule pt-4">
        <p aria-live="polite" className={`mb-3 font-semibold ${valid ? "" : "text-urgent"}`}>
          {valid ? `${words.chosen} ${dateTime(date.toISOString(), timezone)}` : problem}
        </p>
        <div className="flex gap-2">
          <Button tone="answer" className="flex-1" disabled={!valid || busy} onClick={() => date && onConfirm(date.toISOString())}>{busy ? "Saving…" : "Tell the customer"}</Button>
          <Button tone="quiet" onClick={onBack} disabled={busy}>Go back</Button>
        </div>
      </div>
    </div>
  );
}
