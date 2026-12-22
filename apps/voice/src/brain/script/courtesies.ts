import { normalise, wholeWords } from "@pickup/core";

const CLOSING =
  "good ?bye|bye(?:[- ]bye)?|that(?:'s| is|'ll be| will be) (?:all|it|everything)|nothing else|i'm done|बस इतना ही|इतना ही|बस|अलविदा|(?:और )?कुछ (?:और )?नहीं|(?:eso|esto) es todo|(?:eso )?sería todo|es todo|nada más|adiós|hasta luego|chao|chau";
const POLITE =
  "ok|okay|yes|yeah|yep|sure|no|nope|alright|all right|great|perfect|thanks|thank you|so much|very much|a lot|you too|have a (?:good|nice|great) (?:day|one|evening)|(?:i need(?:ed)? )?for (?:now|today)|i need|हाँ|हां|जी|नहीं|नही|ठीक है|अच्छा|धन्यवाद|शुक्रिया|है|था|sí|claro|bueno|vale|perfecto|muchas|gracias|muy amable|por (?:ahora|hoy)|igualmente|que tenga (?:un )?(?:buen|lindo) día";
/** Bounded on purpose, so a long run of "no no no" can't make matching slow. */
const COURTESY = new RegExp(`^(?:${CLOSING}|${POLITE})(?: (?:${CLOSING}|${POLITE})){0,4}$`.normalize("NFC"), "u");
const CLOSES = wholeWords(CLOSING);
const NO_THANKS = /^(?:no|नहीं)[\s,]+(?:thank|muchas gracias|gracias|धन्यवाद|शुक्रिया)/u;

const GREETING =
  /^[\s¡]*(?:(?:hi|hello|hey|good (?:morning|afternoon|evening)|namaste|नमस्ते|नमस्कार|हैलो|हेलो|hola|buen(?:os|as) (?:días|tardes|noches)|buen día|buenas)(?=[\s,.!।]|$)(?: there(?=[,.!]|$|\s+(?!is\b|are\b|was\b)))?(?: [\p{L}\p{M}]+(?=,))?[\s,.!।]*){1,3}/iu;

export const withoutGreeting = (text: string) => text.replace(GREETING, "");

const isCourtesy = (clause: string) => COURTESY.test(normalise(clause).replace(/[\s,.!;।]+/gu, " ").trim());

export interface Trimmed {
  /** What's left once the politeness around it is gone. Empty when there was nothing else. */
  rest: string;
  saidGoodbye: boolean;
}

/** Takes "okay," off the front and "that's all, thanks" off the end. */
export function withoutCourtesies(text: string): Trimmed {
  const clauses = [...text.matchAll(/[^,.!;।]+[,.!;।]*\s*/gu)].map(([clause]) => clause);
  const from = clauses.findIndex((clause) => !isCourtesy(clause));
  if (from === -1) {
    const all = normalise(text).trim();
    return { rest: "", saidGoodbye: CLOSES.test(all) || NO_THANKS.test(all) };
  }
  const to = clauses.findLastIndex((clause) => !isCourtesy(clause)) + 1;
  return {
    rest: clauses.slice(from, to).join("").trim(),
    saidGoodbye: clauses.slice(to).some((clause) => CLOSES.test(normalise(clause))),
  };
}
