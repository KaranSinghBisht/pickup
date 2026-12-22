import { wholeWords } from "./text.ts";

/** Between two clauses: a comma, a dash, a "but" or an "and not". Not the comma in "1,500". */
const BREAKS = new RegExp(`[,;:—](?!\\d)|${wholeWords("but|and not|pero|y no|लेकिन|मगर").source}`, "u");

/** These carry on from the clause before: "I can't promise a time, or that they'll come tomorrow." */
const CARRIES_ON = /^(?:(?:or|nor|that|ni|o|que|या|कि)\s|(?:a|an|the|un|una) \S+$)/u;

/** A "no" by itself answers what was asked. It says nothing about what follows. */
const BARE_NO = /^(?:no|नहीं)$/u;

/** The clauses of a normalised sentence that nothing excuses. An excuse in one clause doesn't cover what another says. */
export function clausesUnless(text: string, isExcuse: (clause: string) => boolean): string[] {
  let isExcused = false;
  return text.split(BREAKS).map((part) => part.trim()).filter((clause) => {
    if (clause === "") return false;
    const isExcusedHere = isExcuse(clause) || (isExcused && CARRIES_ON.test(clause));
    isExcused = isExcusedHere && !BARE_NO.test(clause);
    return !isExcusedHere;
  });
}
