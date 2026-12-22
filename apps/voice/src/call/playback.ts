const MS_PER_CHARACTER = 70;
const TAIL_MS = 1_200;

/** Roughly how long it takes to say this aloud, so we don't hang up over our own goodbye. */
export function speakingMs(text: string): number {
  return text.length * MS_PER_CHARACTER + TAIL_MS;
}
