const DEVANAGARI_ZERO = "०".charCodeAt(0);

/** Turns Devanagari digits into 0-9, and leaves everything else alone. */
export const latinDigits = (text: string): string =>
  text.replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - DEVANAGARI_ZERO));

/** Lowercases, normalises accents to NFC and turns Devanagari digits into 0-9. */
export function normalise(text: string): string {
  return latinDigits(text.normalize("NFC").toLowerCase()).replace(/[’‘]/g, "'");
}

/** Matches any of the words as whole words, in any script (\b only knows Latin). Test it on normalised text. */
export function wholeWords(alternatives: string, flags = "u"): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{M}])(?:${alternatives.normalize("NFC")})(?![\\p{L}\\p{M}])`, flags);
}

/** The words the first matching pattern finds, or null. */
export const firstMatch = (patterns: readonly RegExp[], text: string): string | null =>
  patterns.map((pattern) => text.match(pattern)?.[0]).find(Boolean) ?? null;
