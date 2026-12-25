import type { LanguageCode, RuleFiring } from "@pickup/core";

export type Line =
  | { id: string; kind: "agent" | "caller"; text: string; lang: LanguageCode }
  | { id: string; kind: "rule"; firing: RuleFiring };

/** One bubble per turn: sentences arrive one at a time, but they're one reply. */
export function withReply(lines: Line[], text: string, lang: LanguageCode): Line[] {
  const last = lines.at(-1);
  if (last?.kind !== "agent" || last.lang !== lang) return [...lines, { id: crypto.randomUUID(), kind: "agent", text, lang }];
  return [...lines.slice(0, -1), { ...last, text: `${last.text} ${text}` }];
}
