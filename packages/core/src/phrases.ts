import type { EmergencyKind } from "./call.ts";
import type { LanguageCode } from "./languages.ts";

/**
 * Every line that plain code speaks. The model never writes these.
 * Hindi avoids verb forms that would assume the owner's gender.
 */
export interface Phrases {
  opening(business: string, owner: string): string;
  /** Tells callers they can use this language. */
  invite: string;
  priceDeferral(owner: string): string;
  promiseDeferral(owner: string): string;
  emergency: Record<EmergencyKind, (number: string) => string>;
  emergencyFollowUp(owner: string): string;
  abuseWarning: string;
  abuseEnd: string;
  timeLimit(owner: string): string;
  farewell(owner: string): string;
  lineBusy: string;
  stillThere: string;
}

const en: Phrases = {
  opening: (business, owner) =>
    `Hi, you've reached ${business}. I'm ${owner}'s AI assistant, and this call is transcribed. I'll take your details so ${owner} can call you back. How can we help?`,
  invite: "You can also speak in English.",
  priceDeferral: (owner) => `${owner} will confirm the price with you directly.`,
  promiseDeferral: (owner) => `I'll pass that on as a request, and ${owner} will confirm it with you.`,
  emergency: {
    gas: (n) => `This sounds dangerous. Please get everyone outside now, don't touch any switches, and call ${n}.`,
    fire: (n) => `Please get everyone out now and call ${n}.`,
    injury: (n) => `Please call ${n} right now for medical help.`,
    electric: (n) => `Please don't touch it, keep everyone away, and call ${n} if anyone is hurt.`,
    flood: (n) => `If it's safe, turn off your main water valve and stay away from sockets. If anyone is in danger, call ${n}.`,
  },
  emergencyFollowUp: (owner) => `I'm marking this as urgent for ${owner} right away.`,
  abuseWarning: "I'd like to help, but please keep it respectful or I'll have to end the call.",
  abuseEnd: "I'm ending the call now. Goodbye.",
  timeLimit: (owner) => `We're out of time on this call. I'll pass everything to ${owner}, who will call you back. Goodbye.`,
  farewell: (owner) => `Thank you. I'll pass this to ${owner}, who will call you back. Goodbye.`,
  lineBusy: "Sorry, this line can't take more calls today. Please try again tomorrow.",
  stillThere: "Are you still there?",
};

const hi: Phrases = {
  opening: (business, owner) =>
    `नमस्ते, आपने ${business} को कॉल किया है। मैं ${owner} का AI सहायक हूँ, और यह कॉल लिखी जा रही है। आपकी जानकारी ${owner} तक पहुँचा दी जाएगी, फिर आपको कॉल आएगी। बताइए, क्या काम है?`,
  invite: "आप हिंदी में भी बात कर सकते हैं।",
  priceDeferral: (owner) => `कीमत आपको सीधे ${owner} से पता चलेगी।`,
  promiseDeferral: (owner) => `यह अनुरोध ${owner} तक पहुँचा दिया जाएगा, और वहीं से इसकी पुष्टि होगी।`,
  emergency: {
    gas: (n) => `यह ख़तरनाक हो सकता है। सबको तुरंत बाहर ले जाइए, कोई स्विच मत छुइए, और ${n} पर कॉल कीजिए।`,
    fire: (n) => `सबको तुरंत बाहर निकालिए और ${n} पर कॉल कीजिए।`,
    injury: (n) => `कृपया मेडिकल मदद के लिए अभी ${n} पर कॉल कीजिए।`,
    electric: (n) => `उसे मत छुइए, सबको दूर रखिए, और किसी को चोट लगी हो तो ${n} पर कॉल कीजिए।`,
    flood: (n) => `अगर सुरक्षित हो तो पानी का मेन वाल्व बंद कर दीजिए और बिजली के सॉकेट से दूर रहिए। कोई ख़तरे में हो तो ${n} पर कॉल कीजिए।`,
  },
  emergencyFollowUp: (owner) => `${owner} को यह अभी ज़रूरी बताकर भेजा जा रहा है।`,
  abuseWarning: "आपकी मदद ज़रूर होगी, लेकिन कृपया तमीज़ से बात कीजिए, वरना कॉल काटनी पड़ेगी।",
  abuseEnd: "यह कॉल अब यहीं ख़त्म होती है। नमस्ते।",
  timeLimit: (owner) => `इस कॉल का समय पूरा हो गया है। सारी जानकारी ${owner} तक पहुँचा दी जाएगी और आपको कॉल आएगी। नमस्ते।`,
  farewell: (owner) => `धन्यवाद। सारी जानकारी ${owner} तक पहुँचा दी जाएगी और आपको कॉल आएगी। नमस्ते।`,
  lineBusy: "माफ़ कीजिए, आज इस लाइन पर और कॉल नहीं ली जा सकतीं। कृपया कल कॉल कीजिए।",
  stillThere: "क्या आप लाइन पर हैं?",
};

const es: Phrases = {
  opening: (business, owner) =>
    `Hola, llamó a ${business}. Soy el asistente de inteligencia artificial de ${owner}, y esta llamada se transcribe. Tomaré sus datos para que ${owner} le devuelva la llamada. ¿En qué podemos ayudarle?`,
  invite: "También puede hablar en español.",
  priceDeferral: (owner) => `${owner} le confirmará el precio directamente.`,
  promiseDeferral: (owner) => `Lo paso como solicitud, y ${owner} se lo confirmará.`,
  emergency: {
    gas: (n) => `Esto puede ser peligroso. Salgan todos ahora, no toquen ningún interruptor y llame al ${n}.`,
    fire: (n) => `Salgan todos ahora y llame al ${n}.`,
    injury: (n) => `Por favor llame al ${n} ahora mismo para pedir ayuda médica.`,
    electric: (n) => `No lo toque, mantenga a todos lejos y llame al ${n} si hay alguien herido.`,
    flood: (n) => `Si es seguro, cierre la llave principal del agua y aléjese de los enchufes. Si alguien está en peligro, llame al ${n}.`,
  },
  emergencyFollowUp: (owner) => `Le aviso a ${owner} ahora mismo que es urgente.`,
  abuseWarning: "Quiero ayudarle, pero por favor hable con respeto o tendré que terminar la llamada.",
  abuseEnd: "Voy a terminar la llamada. Adiós.",
  timeLimit: (owner) => `Se acabó el tiempo de esta llamada. Le paso todo a ${owner}, que le devolverá la llamada. Adiós.`,
  farewell: (owner) => `Gracias. Le paso todo a ${owner}, que le devolverá la llamada. Adiós.`,
  lineBusy: "Lo siento, esta línea no puede recibir más llamadas hoy. Por favor intente mañana.",
  stillThere: "¿Sigue ahí?",
};

export const PHRASES: Record<LanguageCode, Phrases> = { en, hi, es };
