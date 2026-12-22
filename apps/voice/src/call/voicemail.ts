/** What a phone network says about a number. Without it, "the number you dialed" may well be a person talking. */
const UNREACHABLE = "(?:not (?:in service|available|reachable|answering)|unavailable|switched off|disconnected)";
const SIN_SERVICIO = "(?:no (?:está|se encuentra) disponible|no existe|está apagado|fuera de servicio)";
const BAND_HAI = "(?:उपलब्ध नहीं|स्विच ऑफ|बंद है|पहुँच से बाहर|पहुंच से बाहर|कवरेज)";

/**
 * Only things a person on the phone has no reason to say. "You've reached Smith
 * Dental" and "I can't take your call" stay out, because people answer that way.
 */
const RECORDINGS: readonly RegExp[] = [
  /\b(?:after|at) the (?:tone|beep)\b/,
  /\breached the voice ?mail(?:box)? (?:of|for)\b/,
  /\bforwarded to (?:an? )?(?:automat\w+ )?voice ?(?:mail|messag)/,
  /\bmailbox (?:is full|is not set up|has not been set up)\b/,
  new RegExp(`\\b(?:number|subscriber|customer|person) you (?:have |are )?(?:dialed|dialled|calling|trying to (?:reach|call)) (?:is|has been) (?:currently )?${UNREACHABLE}`),
  /(?:después de|tras|al (?:oír|escuchar)) (?:la señal|el tono|el pitido)/,
  /después del (?:tono|pitido)/,
  /(?:transferid[oa]|desviad[oa]) al buzón/,
  /buzón (?:de voz )?está lleno/,
  new RegExp(`(?:número|cliente|abonado) (?:al )?que (?:usted )?(?:ha marcado|marcó|está llamando) ${SIN_SERVICIO}`),
  /(?:बीप|टोन) के बाद/,
  new RegExp(`आप जिस (?:व्यक्ति|नंबर|ग्राहक|उपभोक्ता|सब्सक्राइबर) .*${BAND_HAI}`),
  /अपना (?:संदेश|मैसेज) रिकॉर्ड कर/,
].map((pattern) => new RegExp(pattern.source.normalize("NFC"), "u"));

/** True for words that can only come from a voicemail or network recording. When in doubt it's a person. */
export function isVoicemail(words: string): boolean {
  const text = words.normalize("NFC").toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ");
  return RECORDINGS.some((recording) => recording.test(text));
}
