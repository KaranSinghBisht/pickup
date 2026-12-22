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
  /** Said on a callback in place of any other time or promise. */
  ownersTime(owner: string, time: string): string;
  emergency: Record<EmergencyKind, (number: string) => string>;
  emergencyFollowUp(owner: string): string;
  /** For the owner's message: the danger that was reported and what the caller was told to do. */
  dangerReport: Record<EmergencyKind, (number: string) => { headline: string; text: string }>;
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
  ownersTime: (owner, time) => `The time ${owner} gave is ${time}.`,
  emergency: {
    gas: (n) => `This sounds dangerous. Please get everyone outside now, don't touch any switches, and call ${n}.`,
    fire: (n) => `Please get everyone out now and call ${n}.`,
    injury: (n) => `Please call ${n} right now for medical help.`,
    electric: (n) => `Please don't touch it, keep everyone away, and call ${n} if anyone is hurt.`,
    flood: (n) => `If it's safe, turn off your main water valve and stay away from sockets. If anyone is in danger, call ${n}.`,
  },
  emergencyFollowUp: (owner) => `I'm marking this as urgent for ${owner} right away.`,
  dangerReport: {
    gas: (n) => ({
      headline: `Gas danger, told to call ${n}.`,
      text: `The caller reported a gas leak or a smell of gas. They were told to get everyone outside and call ${n}.`,
    }),
    fire: (n) => ({
      headline: `Fire, told to call ${n}.`,
      text: `The caller reported a fire. They were told to get everyone out and call ${n}.`,
    }),
    injury: (n) => ({
      headline: `Someone hurt, told to call ${n}.`,
      text: `The caller reported that someone is hurt. They were told to call ${n} for medical help.`,
    }),
    electric: (n) => ({
      headline: `Electrical danger, told to call ${n} if anyone is hurt.`,
      text: `The caller reported an electrical danger. They were told to keep everyone away and call ${n} if anyone is hurt.`,
    }),
    flood: (n) => ({
      headline: `Flooding, told to call ${n} if anyone is in danger.`,
      text: `The caller reported flooding or a burst pipe. They were told to turn off the water if it's safe, and to call ${n} if anyone is in danger.`,
    }),
  },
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
  ownersTime: (owner, time) => `${owner} का दिया हुआ समय यह है: ${time}।`,
  emergency: {
    gas: (n) => `यह ख़तरनाक हो सकता है। सबको तुरंत बाहर ले जाइए, कोई स्विच मत छुइए, और ${n} पर कॉल कीजिए।`,
    fire: (n) => `सबको तुरंत बाहर निकालिए और ${n} पर कॉल कीजिए।`,
    injury: (n) => `कृपया मेडिकल मदद के लिए अभी ${n} पर कॉल कीजिए।`,
    electric: (n) => `उसे मत छुइए, सबको दूर रखिए, और किसी को चोट लगी हो तो ${n} पर कॉल कीजिए।`,
    flood: (n) => `अगर सुरक्षित हो तो पानी का मेन वाल्व बंद कर दीजिए और बिजली के सॉकेट से दूर रहिए। कोई ख़तरे में हो तो ${n} पर कॉल कीजिए।`,
  },
  emergencyFollowUp: (owner) => `${owner} को यह अभी ज़रूरी बताकर भेजा जा रहा है।`,
  dangerReport: {
    gas: (n) => ({
      headline: `गैस का ख़तरा, ${n} पर कॉल करने को कहा गया।`,
      text: `कॉल पर गैस लीक या गैस की बदबू की बात बताई गई। सबको बाहर ले जाने और ${n} पर कॉल करने को कहा गया।`,
    }),
    fire: (n) => ({
      headline: `आग लगी है, ${n} पर कॉल करने को कहा गया।`,
      text: `कॉल पर आग लगने की बात बताई गई। सबको बाहर निकालने और ${n} पर कॉल करने को कहा गया।`,
    }),
    injury: (n) => ({
      headline: `किसी को चोट लगी है, ${n} पर कॉल करने को कहा गया।`,
      text: `कॉल पर किसी को चोट लगने की बात बताई गई। मेडिकल मदद के लिए ${n} पर कॉल करने को कहा गया।`,
    }),
    electric: (n) => ({
      headline: `बिजली का ख़तरा, चोट लगी हो तो ${n} पर कॉल करने को कहा गया।`,
      text: `कॉल पर बिजली के ख़तरे की बात बताई गई। सबको दूर रखने और किसी को चोट लगी हो तो ${n} पर कॉल करने को कहा गया।`,
    }),
    flood: (n) => ({
      headline: `पानी भर रहा है, ख़तरा हो तो ${n} पर कॉल करने को कहा गया।`,
      text: `कॉल पर पाइप फटने या पानी भरने की बात बताई गई। सुरक्षित हो तो पानी बंद करने और कोई ख़तरे में हो तो ${n} पर कॉल करने को कहा गया।`,
    }),
  },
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
  // "p. m." brings its own full stop.
  ownersTime: (owner, time) => `La hora que indicó ${owner} es el ${time.replace(/\.$/, "")}.`,
  emergency: {
    gas: (n) => `Esto puede ser peligroso. Salgan todos ahora, no toquen ningún interruptor y llame al ${n}.`,
    fire: (n) => `Salgan todos ahora y llame al ${n}.`,
    injury: (n) => `Por favor llame al ${n} ahora mismo para pedir ayuda médica.`,
    electric: (n) => `No lo toque, mantenga a todos lejos y llame al ${n} si hay alguien herido.`,
    flood: (n) => `Si es seguro, cierre la llave principal del agua y aléjese de los enchufes. Si alguien está en peligro, llame al ${n}.`,
  },
  emergencyFollowUp: (owner) => `Le aviso a ${owner} ahora mismo que es urgente.`,
  dangerReport: {
    gas: (n) => ({
      headline: `Peligro de gas, se le indicó llamar al ${n}.`,
      text: `En la llamada se avisó de una fuga o un olor a gas. Se le indicó que salieran todos y que llamara al ${n}.`,
    }),
    fire: (n) => ({
      headline: `Hay fuego, se le indicó llamar al ${n}.`,
      text: `En la llamada se avisó de un incendio. Se le indicó que salieran todos y que llamara al ${n}.`,
    }),
    injury: (n) => ({
      headline: `Hay alguien herido, se le indicó llamar al ${n}.`,
      text: `En la llamada se avisó de que hay alguien herido. Se le indicó que llamara al ${n} para pedir ayuda médica.`,
    }),
    electric: (n) => ({
      headline: `Peligro eléctrico, se le indicó llamar al ${n} si hay heridos.`,
      text: `En la llamada se avisó de un peligro eléctrico. Se le indicó que mantuviera a todos lejos y que llamara al ${n} si hay alguien herido.`,
    }),
    flood: (n) => ({
      headline: `Inundación, se le indicó llamar al ${n} si hay peligro.`,
      text: `En la llamada se avisó de una inundación o una tubería rota. Se le indicó que cerrara el agua si es seguro y que llamara al ${n} si alguien está en peligro.`,
    }),
  },
  abuseWarning: "Quiero ayudarle, pero por favor hable con respeto o tendré que terminar la llamada.",
  abuseEnd: "Voy a terminar la llamada. Adiós.",
  timeLimit: (owner) => `Se acabó el tiempo de esta llamada. Le paso todo a ${owner}, que le devolverá la llamada. Adiós.`,
  farewell: (owner) => `Gracias. Le paso todo a ${owner}, que le devolverá la llamada. Adiós.`,
  lineBusy: "Lo siento, esta línea no puede recibir más llamadas hoy. Por favor intente mañana.",
  stillThere: "¿Sigue ahí?",
};

export const PHRASES: Record<LanguageCode, Phrases> = { en, hi, es };
