import { Check } from "lucide-react";

const STEPS = ["Describe it", "Check it", "Call it"];

/** Where the owner is in setup. `current` counts from 0. */
export function Steps({ current }: { current: number }) {
  return (
    <ol aria-label="Setup steps" className="flex flex-wrap items-center gap-x-6 gap-y-1">
      {STEPS.map((step, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li key={step} aria-current={active ? "step" : undefined} className={`flex items-center gap-2 font-semibold ${active ? "text-ink" : "text-ink-soft"}`}>
            <span
              aria-hidden
              className={`grid size-7 place-items-center rounded-full text-sm ${active ? "bg-carbon text-white" : done ? "bg-slip text-carbon" : "border-[1.5px] border-rule"}`}
            >
              {done ? <Check className="size-4" /> : index + 1}
            </span>
            {step}
            {done && <span className="sr-only">, done</span>}
          </li>
        );
      })}
    </ol>
  );
}
