import type { LanguageCode, Turn } from "@pickup/core";

type Source = Turn["source"];

/** The running record of a call: what the caller said and what was really spoken back. */
export class Transcript {
  constructor(
    readonly turns: Turn[],
    private readonly now: () => Date,
  ) {}

  add(who: Turn["who"], text: string, lang: LanguageCode, source: Source): Turn {
    const id = `t${this.turns.length + 1}-${Math.random().toString(36).slice(2, 6)}`;
    const turn: Turn = { id, who, text, lang, at: this.now().toISOString(), source, interrupted: false, translated: null };
    this.turns.push(turn);
    return turn;
  }

  get callerSpoke(): boolean {
    return this.turns.some((turn) => turn.who === "caller");
  }

  /** Cuts what we said since the caller last spoke down to the words they actually heard. */
  cutTo(heard: string): void {
    const start = this.turns.findLastIndex((turn) => turn.who === "caller") + 1;
    const spoken = this.turns.splice(start);
    if (spoken.length > 0) this.turns.push(...heardTurns(spoken, heard.trim()));
  }
}

function heardTurns(spoken: Turn[], heard: string): Turn[] {
  if (!heard) return [];
  const kept: Turn[] = [];
  let rest = heard;
  for (const turn of spoken) {
    if (rest.startsWith(turn.text)) {
      rest = rest.slice(turn.text.length).trim();
      kept.push(rest ? turn : { ...turn, interrupted: true });
      if (!rest) return kept;
      continue;
    }
    const at = turn.text.indexOf(rest);
    if (at >= 0) return [...kept, { ...turn, text: turn.text.slice(0, at + rest.length), interrupted: true }];
    kept.push(turn);
  }
  // The voice may read text back differently ("eighty-nine dollars"), so trust what was heard.
  const last = kept.pop();
  return last ? [...kept, { ...last, text: rest, interrupted: true }] : [];
}
