import { wholeWords } from "./text.ts";

/** Between two clauses: a comma, a dash, or a "but". Not the comma in "1,500". */
const BREAKS = new RegExp(`[,;:—](?!\\d)|${wholeWords("but|pero|लेकिन|मगर").source}`, "u");

/** These carry on from the clause before: "I can't promise a time, or that they'll come tomorrow." */
const CARRIES_ON = /^(?:(?:or|nor|that|ni|o|que|या|कि)\s|(?:a|an|the|un|una) \S+$)/u;

/** The clauses of a normalised sentence that nothing excuses. An excuse in one clause doesn't cover what another says. */
export function clausesUnless(text: string, isExcuse: (clause: string) => boolean): string[] {
  let isExcused = false;
  return text.split(BREAKS).map((part) => part.trim()).filter((clause) => {
    if (clause === "") return false;
    isExcused = isExcuse(clause) || (isExcused && CARRIES_ON.test(clause));
    return !isExcused;
  });
}
