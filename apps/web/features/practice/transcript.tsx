"use client";

import { ShieldCheck } from "lucide-react";
import { useEffect, useRef } from "react";
import { RULE_LABELS } from "@/features/messages/labels";
import type { Line } from "./use-practice-call";

function RuleLine({ line }: { line: Extract<Line, { kind: "rule" }> }) {
  const { rule, original, reason } = line.firing;
  const modelWroteIt = rule === "price" || rule === "promise";
  return (
    <li className="flex gap-2 rounded-md bg-slip-pale px-4 py-2.5 text-sm">
      <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-urgent" />
      <p>
        <strong>{RULE_LABELS[rule]}.</strong>{" "}
        {modelWroteIt ? <>The AI wrote <q className="line-through decoration-urgent">{original}</q></> : reason}
      </p>
    </li>
  );
}

export function Transcript({ lines, partial }: { lines: Line[]; partial: string }) {
  const end = useRef<HTMLLIElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [lines.length, partial]);
  return (
    <ol aria-live="polite" aria-label="What's been said" className="flex flex-1 flex-col gap-2.5 overflow-y-auto px-5 py-5">
      {lines.map((line) =>
        line.kind === "rule" ? (
          <RuleLine key={line.id} line={line} />
        ) : (
          <li
            key={line.id}
            lang={line.lang}
            className={
              line.kind === "agent"
                ? "max-w-[85%] self-start rounded-md rounded-tl-none bg-desk px-4 py-2.5"
                : "max-w-[85%] self-end rounded-md rounded-tr-none bg-carbon px-4 py-2.5 text-white"
            }
          >
            <span className="sr-only">{line.kind === "agent" ? "Pickup: " : "You: "}</span>
            {line.text}
          </li>
        ),
      )}
      {partial && <li className="max-w-[85%] self-end px-4 text-ink-soft">{partial}</li>}
      <li ref={end} aria-hidden />
    </ol>
  );
}
