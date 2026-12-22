import { normalise, wholeWords } from "./text.ts";

const DAY = "today|tomorrow|tonight|this (?:morning|afternoon|evening)|monday|tuesday|wednesday|thursday|friday|saturday|sunday";
const DIA = "hoy|mañana|el (?:lunes|martes|miércoles|jueves|viernes|sábado|domingo)|a las? \\p{L}+|a las? \\d+";
const DIN = "आज|कल|परसों|सोमवार|मंगलवार|बुधवार|गुरुवार|शुक्रवार|शनिवार|रविवार|बजे|सुबह|शाम";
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
  // Hindi
  wholeWords("(?:कन्फर्म|कन्फ़र्म|पक्का|पक्की|बुक|तय)\\s+(?:हो (?:गई|गया|चुकी|चुका)|है|कर (?:दी|दिया))"),
  wholeWords("(?:आ|पहुँच|पहुंच) जाएं?ग[ेीा]|(?:आएंगे|आएँगे|आएगा|आएगी|पहुंचेंगे|पहुँचेंगे)|गारंटी"),
  wholeWords(`(?:आ|पहुँच|पहुंच) ${HINDI_WILL_GO}|आ(?:ऊँगा|ऊंगा|ऊँगी|ऊंगी)`),
  wholeWords(`(?:${DIN})(?!\\s+से)(?:\\s+${HINDI_WORD}){0,4}\\s+(?:(?:आ|पहुँच|पहुंच) रह[ेाी] हैं?|मिलते हैं)`),
  wholeWords(`(?:बुकिंग|अपॉइंटमेंट)(?:\\s+${HINDI_WORD}){0,3}\\s+(?:कर (?:दी|दिया)|हो (?:गई|गया)|है)`),
  // Spanish
  wholeWords("(?:está|queda|quedó|ha sido|tiene)\\s+(?:\\p{L}+\\s+)?(?:confirmad[oa]|reservad[oa]|agendad[oa]|programad[oa])"),
  wholeWords("(?:llegará|irá|pasará|estará allí|estará ahí|va a (?:llegar|ir|pasar))|garantiz\\p{L}+|(?:le|se lo) prometo"),
  wholeWords("(?:le|te|lo|la|los) (?:agend|reserv|program|confirm|apunt)(?:é|o|amos)|(?:he|hemos) (?:agendado|reservado|programado|confirmado)"),
  wholeWords("(?:llegarán|irán|vendrá|vendrán|iremos|llegaremos|iré|llegaré)|nos vemos|(?:va|van|voy|vamos) en camino|estar(?:á|án|é|emos) (?:allí|allá|ahí|en su \\p{L}+)"),
  wholeWords(`(?:cita|visita) (?:es|será|queda) (?:${DIA})`),
];

const TIME = "(?: (?:morning|afternoon|evening|night))?(?: (?:at|around|by) \\p{L}*\\d*(?::\\d+)?(?: [ap]m)?)?";
const HORA = "(?: (?:por|en) la \\p{L}+)?(?: a las? [\\p{L}\\d:]+)?";

/** Agreeing to a day. It sounds like a booked visit, unless it's about when to phone. */
const AGREED_DAYS = [
  wholeWords(`(?:${DAY})${TIME} (?:works|is (?:fine|good|perfect|great|okay|ok)|suits|sounds (?:good|great|fine))`),
  wholeWords(`can (?:come|be there|make it|visit|stop by|get there|do it)(?: [\\p{L}']+){0,3} (?:${DAY}|(?:at|around|by) \\d+)`),
  wholeWords("(?:आज|कल|परसों) ठीक (?:है|रहेगा)"),
  wholeWords(`(?:${DIN})(?:\\s+${HINDI_WORD}){0,4}\\s+(?:आ|पहुँच|पहुंच) सक(?:ते|ती|ता)`),
  wholeWords(`(?:hoy|mañana|el (?:lunes|martes|miércoles|jueves|viernes|sábado|domingo))${HORA} (?:funciona|(?:me|nos) (?:viene|queda) bien|está (?:bien|perfecto))`),
  wholeWords(`pueden? (?:ir|venir|pasar|llegar)(?: \\p{L}+){0,3} (?:${DIA})`),
];
/** A day that suits a phone call, or suits the caller, isn't a visit. */
const NOT_A_VISIT = wholeWords("call(?:s|ed|ing|back)?|phone|ring|for you|llam\\p{L}+|teléfono|कॉल|फ़ोन|फोन|बात");

/** Words that make a commitment conditional or deny it, which is fine to say. */
const NOT_A_PROMISE = wholeWords(
  "nothing|nobody|never|hasn't|haven't|doesn't|not|isn't|aren't|won't|can't|cannot|until|unless|once|if|whether|नहीं|बाद|अगर|जब तक|no|hasta|cuando|si",
);

/** The "no" in these is reassurance. It doesn't deny the promise that follows. */
const REASSURANCE = wholeWords("no (?:problem|problema|worries|trouble)|not a problem|no hay (?:ningún )?problema|no se preocupe|कोई बात नहीं|कोई दिक्कत नहीं|चिंता न करें");

/** "Your call will come" and "your message will reach them" aren't visits. */
const HINDI_CALLBACK = wholeWords(
  `(?:कॉल|फ़ोन|फोन|जवाब)\\s+(?:आएगा|आएगी|आ जाएगी|आ जाएगा)|(?:बात|संदेश|मैसेज|जानकारी|अनुरोध)(?:\\s+${HINDI_WORD}){0,3}\\s+(?:पहुँच|पहुंच) जाए(?:गा|गी)`,
);

const firstMatch = (patterns: RegExp[], text: string): string | null =>
  patterns.map((pattern) => text.match(pattern)?.[0]).find(Boolean) ?? null;

/** Words of commitment anywhere, even in a question or after a "not". For words we'd repeat, not say ourselves. */
export function commitmentIn(words: string): string | null {
  const text = normalise(words).replace(HINDI_CALLBACK, "");
  return firstMatch([...COMMITMENTS, ...AGREED_DAYS], text);
}

/** Why this sentence promises something only the owner can promise, or null. */
export function promiseProblem(sentence: string): string | null {
  const whole = normalise(sentence);
  const text = whole.replace(HINDI_CALLBACK, "").replace(REASSURANCE, "");
  if (text.trimEnd().endsWith("?") || NOT_A_PROMISE.test(text)) return null;
  const match = firstMatch(COMMITMENTS, text) ?? (NOT_A_VISIT.test(whole) ? null : firstMatch(AGREED_DAYS, text));
  return match ? `Only the owner can promise this: "${match}"` : null;
}
