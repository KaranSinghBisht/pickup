"use client";

import { ShieldCheck } from "lucide-react";
import { useEffect, useRef } from "react";
import { RULE_LABELS } from "@/features/messages/labels";
import { wroteIt } from "@/features/messages/rule-note";
import type { Line } from "./use-practice-call";

function RuleLine({ line }: { line: Extract<Line, { kind: "rule" }> }) {
  const { rule, original, reason } = line.firing;
  return (
    <li className="flex max-w-[88%] gap-2.5 self-start rounded-[3px] bg-slip px-4 py-2.5 text-ink">
      <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-urgent" />
      <p>
        <strong className="font-semibold">{RULE_LABELS[rule]}.</strong>{" "}
        {wroteIt(line.firing) ? <>The AI was about to say <del className="decoration-urgent decoration-2">{original}</del></> : reason}
      </p>
    </li>
  );
}

function SpokenLine({ line, isRecent }: { line: Exclude<Line, { kind: "rule" }>; isRecent: boolean }) {
  const isPickup = line.kind === "agent";
  const side = isPickup ? "self-start text-white" : "self-end text-right text-slip";
  return (
    <li lang={line.lang} className={`max-w-[88%] leading-snug font-medium transition-[font-size] duration-200 sm:max-w-[80%] ${side} ${isRecent ? "text-xl sm:text-[1.375rem]" : "text-base"}`}>
      <span className="sr-only">{isPickup ? "Pickup: " : "You: "}</span>
      {line.text}
    </li>
  );
}

/** Live captions: Pickup on the left, the caller on the right, with the latest words largest. */
export function Transcript({ lines, partial }: { lines: Line[]; partial: string }) {
  const end = useRef<HTMLLIElement>(null);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [lines, partial]);
  // The slip takes some of the room when it arrives, so stay at the last words.
  useEffect(() => {
    if (!list.current) return;
    const observer = new ResizeObserver(() => end.current?.scrollIntoView({ block: "nearest" }));
    observer.observe(list.current);
    return () => observer.disconnect();
  }, []);
  return (
    <ol ref={list} aria-live="polite" aria-label="What's been said" className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto wrap-anywhere px-5 py-5 [mask-image:linear-gradient(transparent,#000_1.75rem)] sm:px-7">
      {lines.map((line, index) =>
        line.kind === "rule" ? <RuleLine key={line.id} line={line} /> : <SpokenLine key={line.id} line={line} isRecent={index >= lines.length - 2} />,
      )}
      {partial && <li className="max-w-[80%] self-end text-right text-xl leading-snug text-slip/85">{partial}</li>}
      <li ref={end} aria-hidden />
    </ol>
  );
}
