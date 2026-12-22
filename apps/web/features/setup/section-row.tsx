"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import type { Problems } from "./basics-editor";

interface SectionRowProps {
  title: string;
  /** The current answer in a few words, so nothing needs opening just to check it. */
  value: string;
  /** Profile fields edited in here. If one of them has a problem, the section opens. */
  fields: string[];
  /** A new object on every save attempt, so a section closed with its problem unfixed opens again. */
  problems: Problems;
  children: ReactNode;
}

/** One drafted answer: readable when closed, editable when open. */
export function SectionRow({ title, value, fields, problems, children }: SectionRowProps) {
  const [open, setOpen] = useState(false);
  const hasProblem = fields.some((field) => problems[field]);
  useEffect(() => { if (hasProblem) setOpen(true); }, [hasProblem, problems]);
  return (
    <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)} className="group border-b border-rule">
      <summary className="grid list-none grid-cols-[1fr_auto] items-center gap-x-4 rounded-md py-4 hover:bg-desk sm:grid-cols-[10rem_1fr_auto] [&::-webkit-details-marker]:hidden">
        <span className={`font-semibold ${hasProblem ? "text-urgent" : ""}`}>{title}</span>
        <span className="max-sm:row-start-2 max-sm:col-span-2 min-w-0 break-words text-ink-soft group-open:invisible">{value || "Nothing yet"}</span>
        <span className="inline-flex items-center gap-1 font-semibold text-carbon">
          <span className="group-open:hidden">Edit</span><span className="hidden group-open:inline">Close</span>
          <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
        </span>
      </summary>
      <div className="pt-1 pb-7">{children}</div>
    </details>
  );
}
