import { firstMatch, wholeWords } from "./text.ts";

/**
 * Agreeing to a day, as in "Tomorrow works". Nobody said "booked", but a caller
 * hears a visit. It's fine when it's about when to phone, or what suits the caller.
 */

const MONTH = "january|february|march|april|may|june|july|august|september|october|november|december";
const DAY = `today|tomorrow|tonight|this (?:morning|afternoon|evening)|next week|(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:${MONTH}) \\d+|the \\d+(?:st|nd|rd|th)`;
/** An hour said in digits or words. */
export const HOUR = "(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|noon|midday|half past)";
const CLOCK = `\\d+(?::\\d+)? ?[ap]\\.?m\\.?|${HOUR} o'clock`;
const WHEN = `(?:${DAY}|${CLOCK}|that (?:time|day))(?: (?:morning|afternoon|evening|night))?(?: (?:at|around|by) [\\p{L}\\d:]+(?: [ap]m)?)?`;
const GOOD = "(?:fine|good|perfect|great|okay|ok|possible)";

const DIA = "hoy|mañana|el (?:lunes|martes|miércoles|jueves|viernes|sábado|domingo)|el \\d+ de \\p{L}+";
const CUANDO = `(?:${DIA})(?: (?:por|en) la \\p{L}+)?(?: a las? [\\p{L}\\d:]+)?`;

const DIN = "आज|कल|परसों|सोमवार|मंगलवार|बुधवार|गुरुवार|शुक्रवार|शनिवार|रविवार";
const WORD = "[\\p{L}\\p{M}\\d]+";

const AGREED_DAYS = [
  wholeWords(`(?:${WHEN})(?: works| suits| it is|(?:'s| is| would be| should be| will be| sounds) ${GOOD})`),
  wholeWords(`(?:can|could) (?:come|be there|make it|make|visit|stop by|get there|do it|do)(?: [\\p{L}']+){0,3} (?:${DAY}|(?:at|around|by) ${HOUR}|${CLOCK})`),
  wholeWords(`(?:is|are|'s|'re) (?:available|free) (?:on )?(?:${DAY}|(?:at|around|by) ${HOUR}|${CLOCK})|works for (?:${DAY})`),
  wholeWords(`${CUANDO} (?:funciona|perfecto|sí se puede|es posible|(?:le|me|nos) (?:viene|queda) bien|está (?:bien|perfecto))`),
  wholeWords(`pueden? (?:ir|venir|pasar|llegar|estar)(?: \\p{L}+){0,3} (?:${DIA}|a las? [\\p{L}\\d:]+)`),
  wholeWords(`(?:${DIN})(?: (?:सुबह|दोपहर|शाम|का समय|का दिन))? (?:ठीक (?:है|रहेगा)|चलेगा|हो जाएगा|हो जाएगी)`),
  wholeWords(`(?:${DIN})(?: ${WORD}){0,4} (?:आ|पहुँच|पहुंच) सक(?:ते|ती|ता)`),
];

const ELSEWHERE = wholeWords(
  "call(?:s|ed|ing|back)?|phone|ring|for you|suits you|by appointment|" +
    "llam\\p{L}+|teléfono|anot\\p{L}+|(?:me|nos) dijo|(?:diré|pasaré|comentaré) a \\p{L}+ que|" +
    "कॉल|फ़ोन|फोन|बात|आपके लिए|आपको",
);

/** False when the sentence is about phoning, about what the caller wants, or about opening hours. */
export const isAboutVisit = (text: string): boolean => !ELSEWHERE.test(text);

export const agreedDayIn = (text: string): string | null => firstMatch(AGREED_DAYS, text);
