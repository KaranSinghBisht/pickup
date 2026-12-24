import { wholeWords } from "./text.ts";

/**
 * "I've noted your visit for today." Nobody said "booked", but a caller hears an appointment.
 * Noting a request is fine: "I've noted that you'd like a visit today."
 */

const DAY = "(?:next )?(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|week)|today|tomorrow|tonight|this (?:morning|afternoon|evening)|\\d+";
const DIA = "hoy|mañana|pasado mañana|(?:el |este |próximo )*(?:lunes|martes|miércoles|jueves|viernes|sábado|domingo)|esta (?:mañana|tarde|noche)|el \\d+|las? \\d+";
const DIN = "आज|कल|परसों|सोमवार|मंगलवार|बुधवार|गुरुवार|शुक्रवार|शनिवार|रविवार|\\d+ बजे";

const VISIT = "(?:visit|appointment|booking)";
const VISITA = "(?:visita|cita|reserva)";
const VISIT_HINDI = "(?:विज़िट|विजिट|अपॉइंटमेंट|बुकिंग)";
/** Up to four words, none of which make it a request, a wish or a question of time. */
const BETWEEN_HINDI = "(?: (?!अनुरोध|रिक्वेस्ट|निवेदन|इच्छा|समय|चाह)[\\p{L}\\p{M}\\d]+){0,4}";

export const NOTED_VISITS = [
  wholeWords(`(?:noted|recorded|logged|written|wrote|put)(?: down)? (?:your|the|a) (?:\\p{L}+ )?${VISIT} (?:down )?(?:(?:for|on|at) )?(?:${DAY})`),
  wholeWords(`(?:your|the) (?:\\p{L}+ )?${VISIT} (?:is|has been) (?:noted|recorded|logged|down) (?:(?:for|on|at) )?(?:${DAY})`),
  wholeWords(`(?:anot|apunt|registr)(?:é|o|amos|ad[oa]) (?:su|tu|la|una) ${VISITA} (?:(?:para|a|en) )?(?:${DIA})`),
  wholeWords(`${VISITA} (?:ya )?(?:está|queda|quedó|ha quedado) (?:anotad|apuntad|registrad)a (?:(?:para|a) )?(?:${DIA})`),
  wholeWords(`${VISIT_HINDI}(?: की)? (?:${DIN})${BETWEEN_HINDI} नोट (?:कर|हो)`),
  wholeWords(`(?:${DIN})(?: (?:की|के लिए|सुबह|दोपहर|शाम|\\d+|बजे|आपकी)){0,5} ${VISIT_HINDI}${BETWEEN_HINDI} नोट (?:कर|हो)`),
];
