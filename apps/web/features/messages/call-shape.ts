import type { CallRecord, Turn } from "@pickup/core";

/** An unhurried speaking pace, used only to spread a turn's words around the moment it was said. */
const MS_PER_WORD = 330;
const LONGEST_WORD = 12;
/** One side speaking again after this long has paused, and isn't carrying on. */
const PAUSE_MS = 1500;

export interface WordMark {
  /** Where along the call, from 0 to 100. */
  x: number;
  /** From 0 to 1, by the length of the word. */
  size: number;
}

export interface TurnShape {
  turn: Turn;
  /** Seconds into the call. */
  second: number;
  marks: WordMark[];
}

export interface CallShape {
  seconds: number;
  /** The room one word takes up, from 0 to 100, so marks can leave a gap between them. */
  wordWidth: number;
  turns: TurnShape[];
}

const wordsIn = (text: string) => text.split(/\s+/).filter(Boolean);
const lengthOf = (turn: Turn) => wordsIn(turn.text).length * MS_PER_WORD;
const timeOf = (turn: Turn) => Date.parse(turn.at);

/** The same side carrying on straight after its last words. */
export function carriesOn(previous: Turn | undefined, turn: Turn): boolean {
  return previous?.who === turn.who && timeOf(turn) - timeOf(previous) < PAUSE_MS;
}

/** Turns by the same side with nothing in between. */
function runs(transcript: Turn[]): Turn[][] {
  const grouped: Turn[][] = [];
  for (const turn of transcript) {
    const current = grouped.at(-1);
    if (current && carriesOn(current.at(-1), turn)) current.push(turn);
    else grouped.push([turn]);
  }
  return grouped;
}

const lengthOfAll = (run: Turn[] = []) => run.reduce((total, turn) => total + lengthOf(turn), 0);

/** How long the other side needs in the gap beside a run. The same side after a pause has a time of its own. */
const neededBy = (run: Turn[], beside?: Turn[]) => (beside?.[0]?.who === run[0]?.who ? 0 : lengthOfAll(beside));

/** The part of a gap that belongs to one side. When both don't fit, each gets its share by words, one after the other. */
function shareOf(gap: number, mine: number, theirs: number): number {
  return mine + theirs <= gap ? mine : (gap * mine) / (mine + theirs);
}

/** When a run was spoken. A turn's time is when Pickup began it, or when the caller finished it. */
function windowOf(grouped: Turn[][], index: number, limits: { start: number; end: number }): [number, number] {
  const run = grouped[index]!;
  const [first, last] = [timeOf(run[0]!), timeOf(run.at(-1)!)];
  const [before, after] = [grouped[index - 1], grouped[index + 1]];
  if (run[0]!.who === "caller") {
    const free = first - (before ? timeOf(before[0]!) : limits.start);
    return [first - shareOf(free, lengthOfAll(run), neededBy(run, before)), Math.max(first, last)];
  }
  const free = (after ? timeOf(after[0]!) : limits.end) - first;
  return [first, first + shareOf(free, lengthOfAll(run), neededBy(run, after))];
}

function placeWords(run: Turn[], [from, to]: [number, number], x: (moment: number) => number): WordMark[][] {
  const total = run.reduce((count, turn) => count + wordsIn(turn.text).length, 0);
  let placed = 0;
  return run.map((turn) => wordsIn(turn.text).map((word) => {
    const share = (placed++ + 0.5) / total;
    return { x: x(from + (to - from) * share), size: Math.min([...word].length, LONGEST_WORD) / LONGEST_WORD };
  }));
}

/** One mark for each word, placed by when each turn was said. Null when there's too little to draw. */
export function callShape({ startedAt, endedAt, transcript }: Pick<CallRecord, "startedAt" | "endedAt" | "transcript">): CallShape | null {
  const last = transcript.at(-1);
  if (!last || transcript.length < 2) return null;
  const start = Date.parse(startedAt);
  const end = Math.max(endedAt ? Date.parse(endedAt) : timeOf(last) + lengthOf(last), timeOf(last) + 1, start + 1);
  const x = (moment: number) => Math.min(100, Math.max(0, ((moment - start) / (end - start)) * 100));
  const grouped = runs(transcript);
  const turns = grouped.flatMap((run, index) => {
    const spoken = windowOf(grouped, index, { start, end });
    const marks = placeWords(run, spoken, x);
    return run.map((turn, position) => ({
      turn, second: Math.max(0, Math.round((timeOf(turn) - start) / 1000)), marks: marks[position] ?? [],
    }));
  });
  return { seconds: Math.round((end - start) / 1000), wordWidth: (MS_PER_WORD / (end - start)) * 100, turns };
}
