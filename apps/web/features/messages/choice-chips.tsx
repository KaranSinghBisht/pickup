import type { Choice } from "./visit-times";

interface ChoiceChipsProps {
  /** Names the group, and says what is being chosen. */
  legend: string;
  name: string;
  choices: (Choice & { number?: string })[];
  selected: string;
  onSelect(value: string): void;
  className: string;
}

/** One tap to choose. They're radio buttons underneath, so the arrow keys work too. */
export function ChoiceChips({ legend, name, choices, selected, onSelect, className }: ChoiceChipsProps) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm text-ink-soft">{legend}</legend>
      <div className={`grid gap-1.5 ${className}`}>
        {choices.map(({ value, label, number }) => (
          <label
            key={value}
            className="grid min-h-11 cursor-pointer place-content-center rounded-md border-[1.5px] border-rule bg-white level px-1 text-center leading-tight font-medium transition-colors select-none hover:border-ink-soft has-checked:border-carbon has-checked:bg-carbon has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-carbon"
          >
            <input type="radio" name={name} value={value} checked={selected === value} onChange={() => onSelect(value)} className="sr-only" />
            {number && <span className="wide text-xl leading-none">{number}</span>}
            <span className={number ? "text-sm" : ""}>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
