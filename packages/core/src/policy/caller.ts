import type { EmergencyKind } from "../call.ts";
import { DANGERS } from "./danger-words.ts";
import { normalise, wholeWords } from "./text.ts";

/** Where one thing said ends and another begins. */
const BREAKS = new RegExp(`[.,;:!?।¿¡—\\n]+|${wholeWords("but|and|so|because|pero|y|porque|लेकिन|मगर|और").source}`, "u");

/** "I'm not sure" and "I'm not joking" deny nothing. */
const NOT_A_DENIAL = wholeWords(
  "not (?:sure|certain|joking|kidding|lying)|don't know|no idea|no (?:es )?(?:broma|mentira)|no (?:sé|estoy segur[oa])|पता नहीं|मज़ाक नहीं|मजाक नहीं",
  "gu",
);
/** Answers a question we asked: "No the pipe burst." Spoken words often come without the comma. */
const JUST_NO = /^(?:no|nope|नहीं)(?= (?:it|it's|its|there's|there|i|i'm|we|he|he's|she|she's|they|the|my|our|this|that|el|la|los|las|mi|su)(?!\p{L}))/u;

const DENIAL = "no|not|never|without|nobody|nobody's|no one|no one's|nothing|\\p{L}+n't|cannot|sin|nadie|ni|ningún|ninguna|नहीं|बिना";
/** What may stand between a "no" and the danger it denies: "no smell of gas", "I don't think there's a fire". */
const BETWEEN =
  "a|an|any|the|is|was|are|were|been|be|being|it|it's|there|there's|have|has|had|got|really|actually|even|currently|more|longer|sign|signs|sort|kind|of|like|think|believe|see|seeing|smell|hear|from|" +
  "hay|está|se|es|un|una|ningún|ninguna|huele|olor|de|veo|que|tiene|tengo|tenemos|creo|कोई";
/** Up to three words more when the danger is one of a list: "no gas leak or flooding". */
const DENIED_BEFORE = new RegExp(`(?<![\\p{L}\\p{M}])(?:${DENIAL})(?: (?:${BETWEEN}))* (?:(?:[\\p{L}\\p{M}']+ ){1,4}(?:or|nor|ni|o|या) (?:(?:${BETWEEN}) )*)?$`, "u");
/** In Hindi the "no" comes after: "गैस लीक नहीं है". */
const DENIED_AFTER = /^ नहीं(?![\p{L}\p{M}])/u;

function isDenied(clause: string, from: number, to: number): boolean {
  return DENIED_BEFORE.test(clause.slice(0, from)) || DENIED_AFTER.test(clause.slice(to));
}

/** Every danger in the caller's words, the worst first. A "no" only denies what it's said about. */
export function detectEmergencies(callerText: string): EmergencyKind[] {
  const clauses = normalise(callerText)
    .split(BREAKS)
    .map((clause) => clause.trim().replace(JUST_NO, "").replace(NOT_A_DENIAL, "…").trim());
  const isIn = (clause: string, pattern: RegExp) =>
    [...clause.matchAll(pattern)].some((match) => !isDenied(clause, match.index, match.index + match[0].length));
  return DANGERS.filter(([, patterns]) => clauses.some((clause) => patterns.some((pattern) => isIn(clause, pattern)))).map(([kind]) => kind);
}

export const detectEmergency = (callerText: string): EmergencyKind | null => detectEmergencies(callerText)[0] ?? null;

const ABUSE = wholeWords(
  "fuck (?:you|off)|bitch|bastard|asshole|motherfucker|मादरचोद|बहनचोद|चूतिया|भोसड़ी[\\p{L}\\p{M}]*|हरामी|puta|hijo de puta|pendejo|cabrón|vete a la mierda",
);

export function isAbusive(callerText: string): boolean {
  return ABUSE.test(normalise(callerText));
}
