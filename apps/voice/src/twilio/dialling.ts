import { AppError } from "../errors.js";

/**
 * +1 also covers Caribbean countries and premium numbers that cost far more
 * than a US call and are a common target for toll fraud.
 */
const COSTLY_PLUS_ONE =
  /^\+1(?:900|976|242|246|264|268|284|345|441|473|649|658|664|721|758|767|784|809|829|849|868|869|876)/;

/** Refuses numbers outside the countries we're willing to pay to dial. */
export function requireDiallable(number: string, prefixes: readonly string[]): void {
  const match = prefixes.filter((prefix) => number.startsWith(prefix)).sort((a, b) => b.length - a.length)[0];
  const isCostly = match === "+1" && COSTLY_PLUS_ONE.test(number);
  if (match && !isCostly) return;
  throw new AppError("country_not_allowed", 400, "We can't call numbers in that country yet. Try a practice call instead.");
}
