"use client";

import { useEffect, useState } from "react";
import type { Line } from "./use-practice-call";
import type { Turn } from "./voice-wave";

const MS_PER_WORD = 200;
const LONGEST_MS = 3500;

/** With the sound off, a reply counts as being said for about as long as it takes to read. */
function useJustReplied(text: string | null): boolean {
  const [reading, setReading] = useState(false);
  useEffect(() => {
    if (!text) { setReading(false); return; }
    setReading(true);
    const timer = setTimeout(() => setReading(false), Math.min(LONGEST_MS, text.split(" ").length * MS_PER_WORD));
    return () => clearTimeout(timer);
  }, [text]);
  return reading;
}

/** Everything Pickup has said since the caller last spoke. */
function lastReply(lines: Line[]): string | null {
  const since = lines.slice(lines.findLastIndex((line) => line.kind === "caller") + 1);
  return since.flatMap((line) => (line.kind === "agent" ? line.text : [])).join(" ") || null;
}

/** Whose turn it is to talk, from what was said last. */
export function useTurn(lines: Line[], speaking: boolean, voiceOn: boolean): Turn {
  const reply = lastReply(lines);
  const reading = useJustReplied(reply);
  if (speaking || (!voiceOn && reading)) return "pickup";
  return reply ? "caller" : "thinking";
}
