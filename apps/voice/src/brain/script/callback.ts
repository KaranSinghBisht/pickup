import { normalise, wholeWords, type DecisionKind } from "@pickup/core";
import type { CallbackReading } from "../brain.js";
import { asideIn, isQuestion } from "./asides.js";

const NO = wholeWords(
  "no|nope|not|\\p{L}+n't|cannot|unable|never|bad (?:time|day)|too (?:early|late|soon)|busy|another (?:time|day)|i'd (?:rather|prefer)|instead|reschedule|cancel|नहीं|नही|ना|दूसरे दिन|किसी और|बदल|कैंसिल|no puedo|no podré|otro día|otra hora|cancelar|ocupad[oa]",
);
const NO_PROBLEM = wholeWords(
  "no problem|no worries|not a problem|why not|not (?:a )?bad|(?:don't|doesn't|won't) (?:mind|matter)|no (?:issue|objection)|can't wait|no,? that'?s (?:fine|ok|okay|good|perfect|great)|no,? that works|no doubt|कोई बात नहीं|कोई दिक्कत नहीं|no hay problema|sin problema",
);
/** Not an answer yet: "I'm not sure", "let me check", "I didn't hear that". The "sure" in it isn't a yes. */
const UNSURE = wholeWords(
  "not (?:so |really |quite |too |entirely )?(?:sure|certain)|(?:don't|do not) know|no idea|maybe|perhaps|might|(?:let me|have to|need to|i'll) (?:check|see|think|ask)|hold on|hang on|(?<!(?:i'll|will|can) )wait|one (?:second|moment|minute)|" +
    "(?:didn't|don't|can't|couldn't) (?:quite |really )?(?:hear|catch|understand|follow)|" +
    "पता नहीं|(?:समझ|सुनाई) नहीं|शायद|देखना (?:पड़ेगा|होगा)|सोच[\\p{L}\\p{M}]*|रुकिए|एक मिनट|no (?:lo )?sé|no (?:le |te |lo )?(?:entiendo|entendí|escucho|escuché|oigo|oí)|no estoy segur[oa]|quizás?|tal vez|a lo mejor|tengo que (?:ver|pensar\\p{L}*)|déjeme (?:ver|pensar\\p{L}*)|espere|un momento",
  "gu",
);
/** The "good" in these agrees to nothing. */
const GREETING = wholeWords("good (?:morning|afternoon|evening|day|question)|buen(?:os|as) (?:días|tardes|noches)", "gu");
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
  const settled = words.replace(GREETING, " ").replace(NO_PROBLEM, " yes ");
  const calm = settled.replace(UNSURE, " ");
  const saysYes = YES.test(calm);
  // "Yes, but could we do later?" is not agreement: recording it as one would mislead the owner.
  const saysNo = NO.test(calm) || CHANGE.test(calm);
  if (isStillAsking(customerWords, saysYes)) return { outcome: "unclear", isQuestion: true };
  if (saysNo) return { outcome: "cannot_make_it", isQuestion: false };
  if (saysYes && calm === settled) return { outcome: "agreed", isQuestion: false };
  return { outcome: "unclear", isQuestion: isQuestion(customerWords) };
}
