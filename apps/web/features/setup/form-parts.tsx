"use client";

import { Plus, X } from "lucide-react";
import { useId, type ReactNode } from "react";

interface FieldProps {
  label: string;
  hint?: string;
  problem?: string;
  children(props: { id: string; "aria-describedby": string | undefined; "aria-invalid": boolean }): ReactNode;
}

export function Field({ label, hint, problem, children }: FieldProps) {
  const id = useId();
  const noteId = hint || problem ? `${id}-note` : undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-semibold">{label}</label>
      {children({ id, "aria-describedby": noteId, "aria-invalid": Boolean(problem) })}
      {(problem ?? hint) && (
        <p id={noteId} className={`mt-1 text-sm ${problem ? "font-medium text-urgent" : "text-ink-soft"}`}>{problem ?? hint}</p>
      )}
    </div>
  );
}

export function RemoveButton({ label, onClick }: { label: string; onClick(): void }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="grid size-11 shrink-0 place-items-center rounded-md text-ink-soft hover:bg-desk hover:text-ink">
      <X aria-hidden className="size-5" />
    </button>
  );
}

export function AddButton({ children, onClick }: { children: ReactNode; onClick(): void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 font-semibold text-carbon hover:bg-desk">
      <Plus aria-hidden className="size-4" />{children}
    </button>
  );
}

interface TextListProps {
  legend: string;
  hint?: string;
  addLabel: string;
  itemLabel: string;
  values: string[];
  max: number;
  onChange(values: string[]): void;
}

export function TextList({ legend, hint, addLabel, itemLabel, values, max, onChange }: TextListProps) {
  return (
    <fieldset>
      <legend className="font-semibold">{legend}</legend>
      {hint && <p className="mb-2 text-sm text-ink-soft">{hint}</p>}
      <ul className="space-y-2">
        {values.map((value, index) => (
          <li key={index} className="flex gap-1">
            <input
              className="field" value={value} maxLength={160} aria-label={`${itemLabel} ${index + 1}`}
              onChange={(event) => onChange(values.map((old, at) => (at === index ? event.target.value : old)))}
            />
            <RemoveButton label={`Remove ${itemLabel.toLowerCase()} ${index + 1}`} onClick={() => onChange(values.filter((_, at) => at !== index))} />
          </li>
        ))}
      </ul>
      {values.length < max && <AddButton onClick={() => onChange([...values, ""])}>{addLabel}</AddButton>}
    </fieldset>
  );
}
