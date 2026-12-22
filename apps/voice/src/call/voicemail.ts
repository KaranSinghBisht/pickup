/**
 * Things recorded greetings say and people answering a call hardly ever do.
 * "I'm not available" and "leave me a message" stay out, because customers say those too.
 */
const GREETINGS: readonly RegExp[] = [
  /\b(?:after|at) the (?:tone|beep)\b/,
  /\byou(?:'ve| have) reached (?!me\b|(?:the |a )?(?:wrong|right)\b)/,
  /\b(?:can't|cannot|can not|unable to) (?:come to|get to|answer) the phone\b/,
  /\b(?:can't|cannot|can not|unable to) (?:take|answer) your call\b/,
  /\bleave (?:your|a) name and\b/,
  /\bplease (?:leave|record) (?:a|your) (?:\w+ )?message\b/,
  /\b(?:person|party|customer|subscriber|number) you (?:are (?:calling|trying to (?:reach|call))|have (?:dialed|dialled|called)|dialed|dialled)\b/,
  /\bforwarded to (?:an? )?(?:automat\w+ )?(?:voice|answering)/,
  /\bmailbox (?:is full|is not set up|has not been set up|belonging to)\b/,
  /(?:después de|tras|al (?:oír|escuchar)) (?:la señal|el tono|el pitido)/,
  /después del (?:tono|pitido)/,
  /dej[ea] (?:su|tu) (?:mensaje|nombre)/,
  /no (?:puedo|podemos) (?:atender|contestar|responder) (?:a )?(?:su|tu) llamada/,
  /(?:transferid[oa]|desviad[oa]) al buzón/,
  /buzón de voz de /,
  /(?:persona|número|cliente) (?:a la |al |a quien )?que (?:usted )?(?:ha marcado|marcó|está llamando|llamó)/,
  /(?:बीप|टोन|संकेत) (?:के|होने के|की आवाज़ के) बाद/,
  /आप जिस (?:व्यक्ति|नंबर|ग्राहक|उपभोक्ता|सब्सक्राइबर)/,
  /जिस (?:व्यक्ति|नंबर|ग्राहक|उपभोक्ता|सब्सक्राइबर) (?:से|को|पर) आप/,
  /अपना (?:संदेश|मैसेज) (?:छोड़|रिकॉर्ड)/,
];

/** True for words that come from a voicemail or network recording, not from a person. */
export function isVoicemail(words: string): boolean {
  const text = words.normalize("NFC").toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ");
  return GREETINGS.some((greeting) => greeting.test(text));
}
