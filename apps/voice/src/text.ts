/** One mark at the end of a sentence, even after "9:30 p.m." or a quoted question. */
export function tidyEnds(line: string): string {
  return line.replace(/([.?!।…])[.।]+(?=\s|$)/gu, "$1");
}
