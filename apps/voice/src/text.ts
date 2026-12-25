/** One mark at the end of a sentence, even after "9:30 p.m." or a quoted question. */
export function tidyEnds(line: string): string {
  return line.replace(/([.?!।…])[.।]+(?=\s|$)/gu, "$1");
}

export const capitalise = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Reads what came over a socket, or null when it isn't JSON. */
export function parseJson(frame: string): unknown {
  try {
    return JSON.parse(frame);
  } catch {
    return null;
  }
}
