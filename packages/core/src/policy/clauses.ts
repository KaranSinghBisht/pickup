import { wholeWords } from "./text.ts";

/** A full stop inside a reply, but not the one in "Dr. Rao", "No. 12" or "5 p.m. tomorrow". */
const FULL_STOP =
  "(?<!(?:^|[\\s(])(?:mr|mrs|ms|dr|sr|sra|srta|rs|approx|no|रु|डॉ|[ap]\\.\\s?m))[.!?।](?=\\s)|(?<=^no)\\.(?=\\s)|" +
  "(?<=\\d ?[ap]\\.\\s?m\\.)\\s(?=[\\p{L}']+ (?:will|is|are|can)(?!\\p{L})|\\p{L}+'(?:ll|re|s) )";
/** An "and" that starts on somebody else: "You needn't call again and Dana will be there." Not "a time and a price". */
const NEW_SUBJECT =
  "(?:and|so) (?=(?:(?:the|your|our|my|a) )?(?!(?:will|can|is|are|has|have|not|then)\\s)[\\p{L}]+(?:'(?:ll|re|s|ve)| (?:will|is|are|can|should|has|have))(?!\\p{L}))|" +
  "y (?=(?:(?:el|la|su) )?\\p{L}+ (?:irá|irán|llegará|llegarán|estará|vendrá|pasará|puede|va a)(?!\\p{L}))|(?<=नहीं (?:[\\p{L}\\p{M}]+ )?)और(?=\\s)";
/** Between two clauses: a comma, a dash, a "but", an "and not", a full stop or a new subject. Not the comma in "1,500". */
const BREAKS = new RegExp(`[,;:—](?!\\d)|${wholeWords("but|and not|pero|y no|लेकिन|मगर").source}|${FULL_STOP}|(?<![\\p{L}\\p{M}])(?:${NEW_SUBJECT})`.normalize("NFC"), "u");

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
