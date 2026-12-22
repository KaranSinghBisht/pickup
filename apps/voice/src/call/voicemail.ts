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
  /\bmailbox (?:(?:belonging to|of|for) .{1,40} )?(?:is full|is not set up|has not been set up)\b/,
  /\bcall (?:cannot|can't|could not) be completed as dial/,
  /\bwhen you (?:have|are) (?:finished|done) recording\b/,
  new RegExp(`\\b(?:number|subscriber|customer|person) you (?:have |are )?(?:dialed|dialled|calling|trying to (?:reach|call)) (?:is|has been) (?:currently )?${UNREACHABLE}`),
  /(?:después de|tras|al (?:oír|escuchar)) (?:la señal|el tono|el pitido)/,
  /después del (?:tono|pitido)/,
  /(?:transferid[oa]|desviad[oa]) al buzón/,
  /buzón (?:de voz )?está lleno/,
  new RegExp(`(?:número|cliente|abonado) (?:al )?que (?:usted )?(?:ha marcado|marcó|está llamando) ${SIN_SERVICIO}`),
  /(?:बीप|टोन) के बाद/,
  new RegExp(`आप जिस (?:व्यक्ति|नंबर|ग्राहक|उपभोक्ता|सब्सक्राइबर) .*${BAND_HAI}`),
  /अपना (?:संदेश|मैसेज) रिकॉर्ड कर/,
].map(composed);

/** Things both recordings and people say. Too common to hang up on, too doubtful to call an answer. */
const DOUBTFUL: readonly RegExp[] = [
  /\byou(?:'ve| have) reached (?!me\b|(?:the )?(?:wrong|right)\b)/,
  /\b(?:can't|cannot|can not|unable to) (?:(?:come|get) to|answer) the phone\b/,
  /\b(?:can't|cannot|can not|unable to) (?:take|answer) your call\b/,
  /\bleave (?:me |us )?(?:your (?:name|number|message|details|info|information|contact)|a (?:\w+ )?message)\b/,
  // Menus, and phones that ask who's calling before they ring.
  /\bpress (?:\d|one|two|three|four|five|six|seven|eight|nine|zero|star|pound|hash)\b/,
  /\b(?:record|say|state) your name\b/,
  /\b(?:reason for (?:calling|your call)|why you(?:'re| are) calling)\b/,
  /\b(?:screening (?:service|this call|your call|calls)|see if (?:this|the) person is available)\b/,
  /(?:marque|presione|pulse|oprima) (?:el |la )?(?:\d|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|cero|asterisco|tecla)/,
  /(?:diga|grabe) su nombre/,
  /(?:motivo|razón) de (?:su|la) llamada/,
  /(?:\d|एक|दो|तीन|चार|पाँच|पांच|शून्य) (?:दबाएं|दबाएँ|दबाइए|दबाए)/,
  /कॉल (?:करने )?का कारण/,
  /\bsorry (?:i|we)(?:'ve| have)? missed (?:you|your call)\b/,
  /\bno one is available to (?:take|answer)\b/,
  /no (?:puedo|podemos) (?:atender|contestar|responder) (?:a )?(?:su|tu) llamada/,
  /dej[ea] (?:sus?|tus?) (?:mensaje|nombre|número|datos)/,
  /dej[ea](?:me|nos) (?:su|tu|un) (?:mensaje|nombre)/,
  /(?:नाम|नंबर|संदेश|मैसेज) (?:छोड़|रिकॉर्ड)/,
  /आप जिस (?:व्यक्ति|नंबर|ग्राहक|उपभोक्ता|सब्सक्राइबर) .*व्यस्त/,
].map(composed);

/** Some Devanagari letters can be written two ways. This makes a pattern match the one `tidy` gives. */
function composed(pattern: RegExp): RegExp {
  return new RegExp(pattern.source.normalize("NFC"), "u");
}

const tidy = (words: string) => words.normalize("NFC").toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ").trim();

/** Where an answer starts: a sentence, or after "but", "so" and "and". Not in "make sure to" or "Bienvenido a Claro". */
const ANSWER_STARTS = String.raw`(?:^|[.!?।¡¿]\s*|,\s*(?:but|so|and|pero|y|लेकिन|पर)\s+)(?:(?:hi|hello|oh|ah|um|well|ok|okay|hola|bueno|नमस्ते|हेलो|अरे)[,.!]?\s+)*`;
const YES_WORDS = String.raw`yes|yeah|yep|sure|that works|that's (?:fine|good|okay|ok)|sí|claro que sí|claro[,.!]|perfecto|está bien|हाँ|हां|जी (?:हाँ|हां)|(?<!नमस्ते )जी[,।]|ठीक है`;
/** "Yes, that's fine, and leave a message with my wife." A greeting has nothing to say yes to. */
const YES = composed(new RegExp(`${ANSWER_STARTS}(?:${YES_WORDS})(?![\\p{L}\\p{M}])`, "u"));

export const saysYes = (words: string): boolean => YES.test(tidy(words));

/** True for words that can only come from a voicemail or network recording. When in doubt it's a person. */
export function isVoicemail(words: string): boolean {
  const text = tidy(words);
  return RECORDINGS.some((recording) => recording.test(text));
}

/** True for words that may come from a recording. Recordings don't ask questions, so a question is a person. */
export function soundsRecorded(words: string): boolean {
  const text = tidy(words);
  return !text.endsWith("?") && [...RECORDINGS, ...DOUBTFUL].some((phrase) => phrase.test(text));
}
