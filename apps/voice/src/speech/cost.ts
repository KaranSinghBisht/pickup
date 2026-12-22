/** US dollars, from Deepgram's price list (December 2026): Aura-2 voices, and Nova-3 in several languages. */
const PER_CHARACTER = 0.03 / 1_000;
const PER_MINUTE_HEARD = 0.0058;

export const costOfSpeaking = (text: string): number => text.length * PER_CHARACTER;
export const costOfListening = (seconds: number): number => (seconds / 60) * PER_MINUTE_HEARD;
