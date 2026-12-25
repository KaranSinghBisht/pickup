import { agreedDayIn, HOUR, isAboutVisit } from "./agreed-days.ts";
import { clausesUnless } from "./clauses.ts";
import { NOTED_VISITS } from "./noted-visits.ts";
import { firstMatch, normalise, wholeWords } from "./text.ts";

const DAY = "today|tomorrow|tonight|this (?:morning|afternoon|evening)|monday|tuesday|wednesday|thursday|friday|saturday|sunday";
const DIA = "hoy|mañana|el (?:lunes|martes|miércoles|jueves|viernes|sábado|domingo)|a las? \\p{L}+|a las? \\d+";
const DIN = "आज|कल|परसों|सोमवार|मंगलवार|बुधवार|गुरुवार|शुक्रवार|शनिवार|रविवार|बजे|सुबह|शाम";
/** When somebody will turn up: "tomorrow", "by noon", "within the hour". */
const SOON = `${DAY}|(?:at|around|by|before|about|within|in) (?:(?:an?|the) )?(?:hour|${HOUR})|shortly|soon`;
const HINDI_WORD = "[\\p{L}\\p{M}\\d]+";
const HINDI_WILL_GO = "जा(?:एगा|एगी|एंगे|एँगे|एंगी|एँगी|ऊँगा|ऊंगा|ऊँगी|ऊंगी)";

const COMMITMENTS = [
  // English
  wholeWords("(?:is|are|you're|it's|that's|has been|have been|i've|we've|i have|we have)(?: now| all)? (?:confirmed|booked|scheduled|reserved|all set)"),
  wholeWords("(?:will|\\p{L}+'ll|is going to|are going to) (?:definitely |certainly )?(?:be there|be at your|come|arrive|visit|show up|send someone|fix it|finish)"),
  wholeWords("guarantee[ds]?|i promise|we promise"),
  wholeWords("(?:put|got|have|pencill?ed|marked) you (?:down|in) for|(?:booked|scheduled) you|you're (?:down for|good to go|in for|on the (?:schedule|calendar))"),
  wholeWords(`see you (?:on|at|then|soon|${DAY})|(?:will|\\p{L}+'ll) see you|expect [\\p{L}']+ (?:at|around|by|on|between|${DAY})`),
  wholeWords(`(?:is|are|\\p{L}+'(?:s|re)) (?:coming|arriving|heading over|stopping by)(?: [\\p{L}']+){0,3} (?:${DAY}|(?:at|around|by) \\d+)|on (?:his|her|their|my|our|the) way`),
  wholeWords(`(?:appointment|visit|booking|slot) is (?:at|on|set|${DAY})`),
  wholeWords("(?:will|\\p{L}+'ll) (?:be (?:fixed|done|repaired|finished|sorted)|get (?:it|this|that) (?:fixed|done|repaired|finished|sorted)|(?:swing|stop|drop) by|get (?:there|to you))"),
  wholeWords(`should (?:be (?:there|over|out|with you)|arrive|come(?! back| on)|get there|make it)(?: [\\p{L}']+){0,2} (?:${SOON})`),
  wholeWords("(?:will|can|could|\\p{L}+'ll) (?:squeeze|fit|slot|get) you in(?! touch)|it's a date|consider (?:it|that|this) (?:done|booked|sorted|fixed)"),
  wholeWords(`(?:will|can|\\p{L}+'ll|going to) (?:send|have) (?!it|that|this|everything|time|questions)(?:(?:a|the|our|your) (?!message|details|request))?(?!details)\\p{L}+ (?:over|out|round|there|at your|to your|to you|with you|come)`),
  wholeWords(`(?:will|\\p{L}+'ll) (?:be (?:over|round|around|out|with you)(?: [\\p{L}']+){0,2} (?:${SOON})|(?:swing|pop|head|nip) (?:past|over|round|in|out|by)|get (?:someone|somebody|a \\p{L}+) (?:out|over|round|there|to you|to your)|take care of (?:it|that|this) (?:${SOON}))|going to (?:swing|pop|head|nip|stop|drop) (?:past|over|round|in|out|by)|make sure [\\p{L}']+ (?:is|gets there|comes|arrives)(?: \\p{L}+){0,2} (?:${SOON})|(?:is|are|\\p{L}+'(?:s|re)) (?:heading|headed|coming|driving) (?:over|round|to you|your way|to your)`),
  // Hindi
  wholeWords("(?:कन्फर्म|कन्फ़र्म|पक्का|पक्की|बुक|तय)\\s+(?:हो (?:गई|गया|चुकी|चुका)|है|कर (?:दी|दिया))"),
  wholeWords("(?:आ|पहुँच|पहुंच) जाएं?ग[ेीा]|(?:आए|आये|पहुंचे|पहुँचे)[ंँ]?ग[ेीा]|गारंटी|किसी को (?:[\\p{L}\\p{M}]+ )?भेज[\\p{L}\\p{M}]*"),
  wholeWords(`(?:आ|पहुँच|पहुंच) ${HINDI_WILL_GO}|आ(?:ऊँगा|ऊंगा|ऊँगी|ऊंगी)`),
  wholeWords(`(?:${DIN})(?!\\s+से)(?:\\s+${HINDI_WORD}){0,4}\\s+(?:(?:आ|पहुँच|पहुंच) रह[ेाी] हैं?|मिलते हैं)`),
  wholeWords(`(?:बुकिंग|अपॉइंटमेंट)(?:\\s+${HINDI_WORD}){0,3}\\s+(?:कर (?:दी|दिया)|हो (?:गई|गया)|है)`),
  // Spanish
  wholeWords("(?:está|queda|quedó|ha sido|tiene)\\s+(?:\\p{L}+\\s+)?(?:confirmad[oa]|reservad[oa]|agendad[oa]|programad[oa])"),
  wholeWords("(?:llegará|irá|pasará|estará allí|estará ahí|va a (?:llegar|ir|pasar))|garantiz\\p{L}+|(?:le|se lo) prometo"),
  wholeWords("(?:le|te|lo|la|los) (?:agend|reserv|program|confirm|apunt)(?:é|o|amos)|(?:he|hemos) (?:agendado|reservado|programado|confirmado)"),
  wholeWords("(?:llegarán|irán|vendrá|vendrán|iremos|llegaremos|iré|llegaré)|nos vemos|(?:va|van|voy|vamos) en camino|estar(?:á|án|é|emos) (?:allí|allá|ahí|en su \\p{L}+)"),
  wholeWords(`(?:cita|visita) (?:es|será|queda) (?:${DIA})`),
  wholeWords(`(?:le|te|lo|la|les) espera(?:mos|n|rá|remos)? (?:${DIA})|(?:le|te|les) (?:mand|envi)(?:o|amos|aré|aremos) (?:a )?(?:alguien|un \\p{L}+|una \\p{L}+)`),
  ...NOTED_VISITS,
];

/** Words that make a commitment conditional or deny it, which is fine to say. "After 5" isn't a condition. */
const NOT_A_PROMISE = wholeWords(
  "nothing|nobody|never|hasn't|haven't|doesn't|don't|not|isn't|aren't|won't|can't|cannot|until|unless|once|if|whether|नहीं|(?<!बजे के )बाद|अगर|जब तक|no|hasta|cuando|si",
);

/** Nothing is promised while it's still up to the owner: "Once Asha confirms, you'll be booked." */
const UP_TO_OWNER = wholeWords(
  "(?:if|once|until|unless|when|after) [\\p{L}']+ (?:has |have )?(?:confirm|agree|approve|accept)\\p{L}*|" +
    "(?:cuando|hasta que|si|una vez que) \\p{L}+ (?:lo |la )?(?:confirm|acept)\\p{L}*|" +
    "(?:कन्फर्म|कन्फ़र्म|पक्का) (?:करने|होने) के बाद|(?:जब तक|अगर|जब) [\\p{L}\\p{M}]+ (?:कन्फर्म|कन्फ़र्म|पक्का)",
);
/** It covers the whole sentence when a part starts with it. "I'll text you when Asha confirms the price" only covers itself. */
const ALL_UP_TO_OWNER = new RegExp(`(?:^|[,;:—]\\s*)(?:(?:and|but|so|y|pero|और) )?${UP_TO_OWNER.source}`, "u");

/** A part that asks from its first word. "They'll be there at 5, okay?" only asks at the end. */
const ASKS_THROUGHOUT = /^(?:so |and |or |then )?(?:am|is|are|do|does|did|can|could|will|would|should|have|has|what|when|where|which|who|how|why|क्या)\s/u;
const SPANISH_QUESTION = /¿[^?]*\?/gu;

/** The "no" in these is reassurance. It doesn't deny the promise that follows. */
const REASSURANCE = wholeWords("no (?:problem|problema|worries|trouble)|not a problem|no hay (?:ningún )?problema|no (?:se|te) preocupes?|don't worry|(?:there's |there is )?no doubt(?: that)?|no matter what|sin duda|चिंता मत (?:करें|करो|कीजिए)|कोई बात नहीं|कोई दिक्कत नहीं|चिंता न करें");
const THANKS = wholeWords("thank(?:s| you)(?: so much| very much)? for (?:calling|phoning|your call|the call)|gracias por (?:llamar\\p{L}*|su llamada)|(?:कॉल|फ़ोन|फोन) करने के लिए (?:धन्यवाद|शुक्रिया)");

/** "Your call will come" and "your message will reach them" aren't visits. */
const HINDI_CALLBACK = wholeWords(
  `(?:कॉल|फ़ोन|फोन|जवाब)\\s+(?:(?:${DIN})\\s+)?(?:आएगा|आएगी|आ जाएगी|आ जाएगा)|(?:बात|संदेश|मैसेज|जानकारी|अनुरोध)(?:\\s+${HINDI_WORD}){0,3}\\s+(?:पहुँच|पहुंच) जाए(?:गा|गी)`,
);

/** Words of commitment anywhere, even in a question or after a "not". For words we'd repeat, not say ourselves. */
export function commitmentIn(words: string): string | null {
  const text = normalise(words).replace(HINDI_CALLBACK, "");
  return firstMatch(COMMITMENTS, text) ?? agreedDayIn(text);
}

/** In "Is that okay, Asha will be there at 5?" only the first part asks. */
const isAsking = (clause: string, sentence: string): boolean => ASKS_THROUGHOUT.test(clause) || clause === sentence;

/** Why this sentence promises something only the owner can promise, or null. */
export function promiseProblem(sentence: string): string | null {
  const whole = normalise(sentence).replace(THANKS, "").replace(REASSURANCE, "").trim();
  if (ALL_UP_TO_OWNER.test(whole)) return null;
  const text = whole.replace(SPANISH_QUESTION, "").replace(HINDI_CALLBACK, "");
  const isQuestion = text.endsWith("?");
  const isHarmless = (clause: string) => (isQuestion && isAsking(clause, text)) || NOT_A_PROMISE.test(clause) || UP_TO_OWNER.test(clause);
  const statements = clausesUnless(text, isHarmless);
  const promiseIn = (clause: string) => firstMatch(COMMITMENTS, clause) ?? (isAboutVisit(whole) ? agreedDayIn(clause) : null);
  const match = statements.map(promiseIn).find(Boolean);
  return match ? `Only the owner can promise this: "${match}"` : null;
}
