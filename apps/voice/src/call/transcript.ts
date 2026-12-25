import type { LanguageCode, Turn } from "@pickup/core";

type Source = Turn["source"];

const MAX_CHARACTERS = 15_000;
const MAX_CALLER_TURNS = 100;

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

  /**
   * True once a call holds more than any real one would: six minutes of talk is
   * about 6,000 characters. Every reply makes the model read all of it again.
   */
  get isFull(): boolean {
    const characters = this.turns.reduce((total, turn) => total + turn.text.length, 0);
    const callerTurns = this.turns.filter((turn) => turn.who === "caller").length;
    return characters > MAX_CHARACTERS || callerTurns > MAX_CALLER_TURNS;
  }

  get callerSpoke(): boolean {
    return this.turns.some((turn) => turn.who === "caller");
  }

  /** The caller's latest words, newest last. */
  lastFromCaller(count: number): string[] {
    return this.turns.filter((turn) => turn.who === "caller").slice(-count).map((turn) => turn.text);
  }

  /** What we've said since the caller last spoke. */
  get saidSinceCaller(): string {
    return this.turns.slice(this.lastCallerTurn + 1).map((turn) => turn.text).join(" ");
  }

  private get lastCallerTurn(): number {
    return this.turns.findLastIndex((turn) => turn.who === "caller");
  }

  /** Cuts what we said since the caller last spoke down to the words they actually heard. */
  cutTo(heard: string): void {
    const spoken = this.turns.splice(this.lastCallerTurn + 1);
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
