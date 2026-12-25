import { LANGUAGES, type CallRecord } from "@pickup/core";
import { inboxNumbers, practiceNote } from "./inbox-numbers";

function Figure({ label, value, isWaiting = false }: { label: string; value: number; isWaiting?: boolean }) {
  return (
    <div className={`flex flex-col-reverse justify-end rounded-[3px] px-2 pt-3 pb-1.5 ${isWaiting ? "bg-slip" : "bg-desk"}`}>
      <dt className={`text-[0.8125rem] leading-tight ${isWaiting ? "text-ink" : "text-ink-soft"}`}>{label}</dt>
      <dd className="wide text-3xl leading-none text-carbon">{value}</dd>
    </div>
  );
}

/** What the line has done so far, counted from the owner's own calls. */
export function Numbers({ calls }: { calls: CallRecord[] }) {
  const numbers = inboxNumbers(calls);
  const languages = numbers.languages.map((code) => LANGUAGES[code].label).join(", ");
  return (
    <div>
      <dl className="grid grid-cols-[1fr_0.9fr_0.9fr_1.12fr] gap-1.5">
        <Figure label="Answered" value={numbers.answered} />
        <Figure label="Waiting" value={numbers.waiting} isWaiting={numbers.waiting > 0} />
        <Figure label="Agreed" value={numbers.agreed} />
        <Figure label={numbers.languages.length === 1 ? "Language" : "Languages"} value={numbers.languages.length} />
      </dl>
      <p className="mt-2 text-sm text-ink-soft">
        {languages && `Callers spoke ${languages}. `}{practiceNote(numbers)}
      </p>
    </div>
  );
}
