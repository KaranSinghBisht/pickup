import { wholeWords } from "./text.ts";

/**
 * "I've noted your visit for today." Nobody said "booked", but a caller hears an appointment.
 * Noting a request is fine: "I've noted that you'd like a visit today."
 */

const DAY = "(?:next )?(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|week)|today|tomorrow|tonight|this (?:morning|afternoon|evening)";
/** A time or a date. Not "2 air conditioners" or "12 Oak Lane". */
const TIME = "\\d+(?::\\d+)?(?: ?(?:[ap]\\.?m|o'clock)|st|nd|rd|th)|\\d+(?::\\d+)?(?= (?:today|tomorrow|tonight|on|in the)|[,.!]|$)";
/** "A visit today would suit you" is a wish. */
const WISH = "(?!(?: (?:morning|afternoon|evening))? (?:would|could|might|if|as (?:a request|(?:your|the) prefer)))";
const DIA = "hoy|mañana|pasado mañana|(?:el |este |próximo )*(?:lunes|martes|miércoles|jueves|viernes|sábado|domingo)|esta (?:mañana|tarde|noche)|el \\d+|las? \\d+(?::\\d+)?(?= (?:de la|en punto|y|hoy|mañana)|[,.!]|$)";
const DIN = "आज|कल|परसों|सोमवार|मंगलवार|बुधवार|गुरुवार|शुक्रवार|शनिवार|रविवार|\\d+ बजे";

const VISIT = "(?:(?!request|prefer|suggest|propos)\\p{L}+ )?(?:visit|appointment|booking)";
const VISITA = "(?<!(?:solicitud|petición|pedido|preferencia) de (?:la |su )?)(?:visita|cita|reserva)";
const VISIT_HINDI = "(?:विज़िट|विजिट|अपॉइंटमेंट|बुकिंग)";
/** Up to four words, none of which make it a request, a wish, or something else that was noted. */
const BETWEEN_HINDI = "(?: (?!अनुरोध|रिक्वेस्ट|निवेदन|इच्छा|समय|चाह|ज़रूरत|जरूरत|पसंद|माँग|मांग|सक|पता|नाम)[\\p{L}\\p{M}\\d]+){0,4}";

export const NOTED_VISITS = [
  wholeWords(`(?:noted|recorded|logged|written|wrote|put)(?: down)? (?:your|the|a) ${VISIT} (?:down )?(?:(?:for|on|at) )?(?:${DAY}|${TIME})${WISH}`),
  wholeWords(`(?:your|the) ${VISIT} (?:is|has been) (?:noted|recorded|logged|down) (?:(?:for|on|at) )?(?:${DAY}|${TIME})${WISH}`),
  wholeWords(`(?:anot|apunt|registr)(?:é|o|amos|ad[oa]) (?:su|tu|la|una) ${VISITA} (?:(?:para|a|en) )?(?:${DIA})(?! como su prefer)`),
  wholeWords(`${VISITA} (?:ya )?(?:está|queda|quedó|ha quedado) (?:anotad|apuntad|registrad)a (?:(?:para|a) )?(?:${DIA})`),
  wholeWords(`${VISIT_HINDI}(?: की)? (?:${DIN})${BETWEEN_HINDI} नोट (?:कर|हो)`),
  wholeWords(`(?:${DIN})(?: (?:की|के लिए|सुबह|दोपहर|शाम|\\d+|बजे|आपकी)){0,5} ${VISIT_HINDI}${BETWEEN_HINDI} नोट (?:कर|हो)`),
];
