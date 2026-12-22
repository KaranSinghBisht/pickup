import type { LanguageCode } from "@pickup/core";

const DEVANAGARI = /[\u0900-\u097F]/;

const COMMON_WORDS: Record<LanguageCode, Set<string>> = {
  en: new Set("the a an is are my i i'm it it's need want have has with and for you your can what how when please hello yes not of to on in this that fix fixed broken much today tomorrow thanks".split(" ")),
  es: new Set("el la los las un una es está mi yo necesito quiero tengo con y para usted su puede qué que cómo cuándo cuánto por favor hola sí de del en esto esta arreglar roto rota mucho hoy mañana gracias me se le al buenos buenas días tardes señor llamo soy".split(" ")),
  hi: new Set("hai hain mera meri mujhe main kya kaise kab kitna kitne chahiye karna karwana karvana hua gaya raha rahi ka ki ke ko se mein aur nahi haan ji namaste kal aaj theek thik kharab paani ghar bhai aap kripya dhanyavaad naam".split(" ")),
};

/** Single words that settle the language on their own. */
const GIVEAWAYS: Record<string, LanguageCode> = {
  hola: "es", gracias: "es", sí: "es", buenos: "es", adiós: "es",
  namaste: "hi", haan: "hi", dhanyavaad: "hi",
  hello: "en", hi: "en", yes: "en", thanks: "en",
};

/**
 * Guesses the language of typed or transcribed words from the script and common
 * words. Returns null when it isn't confident, so the caller can use another clue.
 */
export function detectByText(text: string): LanguageCode | null {
  if (DEVANAGARI.test(text)) return "hi";
  const words = text.toLowerCase().normalize("NFC").replace(/[^\p{L}' ]/gu, " ").split(/\s+/).filter(Boolean);
  const only = words.length === 1 ? words[0] : undefined;
  if (only) return GIVEAWAYS[only] ?? null;
  const scores = (Object.keys(COMMON_WORDS) as LanguageCode[])
    .map((code) => ({ code, score: words.filter((word) => COMMON_WORDS[code].has(word)).length }))
    .sort((a, b) => b.score - a.score);
  const [best, second] = scores;
  if (!best || !second || best.score < 2 || best.score === second.score) return null;
  return best.code;
}

export interface LanguageClues {
  text: string;
  /** Speech recognition's tag, or the language picked on the practice page. */
  tag: LanguageCode | null;
  previousTag: LanguageCode | null;
  current: LanguageCode;
  allowed: readonly LanguageCode[];
  isFirstTurn: boolean;
  isPractice: boolean;
}

const SHORT_WORDS = 2;

/** Decides which language to answer in. Short replies such as "ok" never cause a switch by tag alone. */
export function chooseLanguage(clues: LanguageClues): LanguageCode {
  const { text, tag, previousTag, current, allowed, isFirstTurn, isPractice } = clues;
  const fromText = detectByText(text);
  const isShort = text.trim().split(/\s+/).length <= SHORT_WORDS;
  // On the practice page the tag is a setting, so it only counts at the start or when it was just changed.
  const tagCounts = isFirstTurn || (isPractice ? tag !== previousTag : !isShort);
  const fromTag = tagCounts ? tag : null;
  const choice = (isPractice ? (fromText ?? fromTag) : (fromTag ?? fromText)) ?? current;
  return allowed.includes(choice) ? choice : current;
}
