const ABBREVIATIONS = /(?:^|[\s(])(?:mr|mrs|ms|dr|sr|sra|srta|st|rs|approx|a\.m|p\.m|रु|डॉ)\.$/iu;
/** "No. 12" is a number, and any other "No." is an answer. */
const MAYBE_NUMBER = /(?:^|[\s(])no\.$/iu;
const BOUNDARY = /[.!?।]+["'”’)]*(?=\s)|\n+/gu;

/**
 * Collects streamed tokens and releases whole sentences, so each one can be
 * checked by the rules before it is spoken.
 */
export class SentenceBuffer {
  private pending = "";

  push(token: string): string[] {
    this.pending += token;
    const ready: string[] = [];
    let start = 0;
    for (const match of this.pending.matchAll(BOUNDARY)) {
      const end = match.index + match[0].length;
      const sentence = this.pending.slice(start, end);
      if (ABBREVIATIONS.test(sentence)) continue;
      const next = this.pending.slice(end).trimStart();
      if (MAYBE_NUMBER.test(sentence) && next === "") break;
      if (MAYBE_NUMBER.test(sentence) && /^\p{Nd}/u.test(next) && sentence.trim().length > "No.".length) continue;
      if (sentence.trim()) ready.push(sentence.trim());
      start = end;
    }
    this.pending = this.pending.slice(start);
    return ready;
  }

  flush(): string[] {
    const rest = this.pending.trim();
    this.pending = "";
    return rest ? [rest] : [];
  }
}
