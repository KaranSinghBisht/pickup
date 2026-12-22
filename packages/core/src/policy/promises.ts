import { normalise, wholeWords } from "./text.js";

const COMMITMENTS = [
  // English
  wholeWords("(?:is|are|you're|it's|that's|has been|have been|i've|we've|i have|we have)(?: now| all)? (?:confirmed|booked|scheduled|reserved|all set)"),
  wholeWords("(?:will|'ll|is going to|are going to) (?:definitely |certainly )?(?:be there|be at your|come|arrive|visit|show up|send someone|fix it|finish)"),
  wholeWords("guarantee[ds]?|i promise|we promise"),
  // Hindi
  wholeWords("(?:कन्फर्म|कन्फ़र्म|पक्का|पक्की|बुक|तय)\\s+(?:हो (?:गई|गया|चुकी|चुका)|है|कर (?:दी|दिया))"),
  wholeWords("(?:आ|पहुँच|पहुंच) जाएं?ग[ेीा]|(?:आएंगे|आएँगे|आएगा|आएगी|पहुंचेंगे|पहुँचेंगे)|गारंटी"),
  // Spanish
  wholeWords("(?:está|queda|quedó|ha sido|tiene)\\s+(?:\\p{L}+\\s+)?(?:confirmad[oa]|reservad[oa]|agendad[oa]|programad[oa])"),
  wholeWords("(?:llegará|irá|pasará|estará allí|estará ahí|va a (?:llegar|ir|pasar))|garantiz\\p{L}+|(?:le|se lo) prometo"),
];

/** Words that make a commitment conditional or deny it, which is fine to say. */
const NOT_A_PROMISE = wholeWords(
  "not|isn't|aren't|won't|can't|cannot|until|unless|once|if|whether|नहीं|बाद|अगर|जब तक|no|hasta|cuando|si",
);

/** "Your call will come" is the callback, not a visit. */
const HINDI_CALLBACK = wholeWords("(?:कॉल|फ़ोन|फोन|जवाब)\\s+(?:आएगा|आएगी|आ जाएगी|आ जाएगा)");

/** Why this sentence promises something only the owner can promise, or null. */
export function promiseProblem(sentence: string): string | null {
  const text = normalise(sentence).replace(HINDI_CALLBACK, "");
  if (text.trimEnd().endsWith("?") || NOT_A_PROMISE.test(text)) return null;
  const match = COMMITMENTS.map((pattern) => text.match(pattern)?.[0]).find(Boolean);
  return match ? `Only the owner can promise this: "${match}"` : null;
}
