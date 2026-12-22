import { normalise, wholeWords, type DecisionKind } from "@pickup/core";
import type { CallbackReading } from "../brain.js";
import { asideIn, isQuestion } from "./asides.js";

const NO = wholeWords(
  "no|nope|can't|cannot|can not|won't|not (?:going to )?work|doesn't work|don't|not free|not available|busy|another (?:time|day)|instead|reschedule|cancel|नहीं|नही|ना|दूसरे दिन|किसी और|बदल|कैंसिल|no puedo|no podré|otro día|otra hora|cancelar|ocupad[oa]",
);
const NO_PROBLEM = wholeWords(
  "no problem|no worries|not a problem|no,? that'?s (?:fine|ok|okay|good)|कोई बात नहीं|कोई दिक्कत नहीं|no hay problema|sin problema",
);
const YES = wholeWords(
  "yes|yeah|yep|sure|ok|okay|fine|perfect|great|good|works|sounds good|that'?s fine|see you|हाँ|हां|जी|ठीक|बढ़िया|चलेगा|सही|haan|theek|sí|si|claro|perfecto|vale|bien|de acuerdo|está bien",
);
const CHANGE = wholeWords("but|later|earlier|लेकिन|मगर|बाद में|पहले|pero|más tarde|más temprano");
/** Speech-to-text often drops the question mark, so these count without one. */
const ASKS_WHEN = wholeWords("what time|which day|कितने बजे|किस दिन|कौन से दिन|a qué hora|qué día");

/** "Okay, how much will it cost?" starts like a yes, but they're still asking. "Yes, confirmed" isn't a question. */
function isStillAsking(customerWords: string, saysYes: boolean): boolean {
  if (ASKS_WHEN.test(normalise(customerWords))) return true;
  return asideIn(customerWords) !== null && (!saysYes || isQuestion(customerWords));
}

/** Reads the customer's answer by plain yes, no and change words. */
export function readAnswer(decision: DecisionKind, customerWords: string): CallbackReading {
  const words = normalise(customerWords);
  if (decision === "decline") return { outcome: "acknowledged", isQuestion: asideIn(customerWords) !== null };
  const calm = words.replace(NO_PROBLEM, " yes ");
  const saysYes = YES.test(calm);
  // "Yes, but could we do later?" is not agreement: recording it as one would mislead the owner.
  const saysNo = NO.test(calm) || CHANGE.test(calm);
  if (isStillAsking(customerWords, saysYes)) return { outcome: "unclear", isQuestion: true };
  if (saysNo) return { outcome: "cannot_make_it", isQuestion: false };
  if (saysYes) return { outcome: "agreed", isQuestion: false };
  return { outcome: "unclear", isQuestion: isQuestion(customerWords) };
}
