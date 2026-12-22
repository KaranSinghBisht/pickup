import { withoutCourtesies, withoutGreeting } from "./courtesies.js";
import { takeName } from "./names.js";
import { takeNumber } from "./numbers.js";

export interface Heard {
  name: string | null;
  phone: string | null;
  /** What was said besides greetings, politeness, a name and a number. */
  rest: string;
  saidGoodbye: boolean;
}

/** Keeps the caller's capitals but evens out accents, quotes and digits. */
function plain(text: string): string {
  return text
    .normalize("NFC")
    .replace(/[’‘]/gu, "'")
    .replace(/[०-९]/gu, (digit) => String(digit.charCodeAt(0) - "०".charCodeAt(0)))
    .trim();
}

/** Takes one thing a caller said apart, so a name never ends up as an address. */
export function hear(text: string): Heard {
  const opening = withoutCourtesies(withoutGreeting(plain(text)));
  const { name, rest: withoutName } = takeName(opening.rest);
  const { phone, rest: withoutNumber } = takeNumber(withoutName);
  const closing = withoutCourtesies(withoutNumber);
  return { name, phone, rest: closing.rest, saidGoodbye: opening.saidGoodbye || closing.saidGoodbye };
}
