import type { LanguageCode, Urgency } from "@pickup/core";

export const SLOTS = ["job", "area", "urgency", "name", "callbackTime"] as const;
export type Slot = (typeof SLOTS)[number];

export interface ScriptLines {
  ask: Record<Slot, (owner: string) => string>;
  /** Said before the next question when the caller just answered one. */
  thanks: string;
  hours(hours: string): string;
  hoursUnknown(owner: string): string;
  price(service: string, price: string): string;
  visitPrice(price: string): string;
  /** For a service whose name is in another language. */
  thatPrice(price: string): string;
  /** After the visit price, for the part nobody has priced. */
  workPrice(owner: string): string;
  isAi(owner: string): string;
  /** Yes to "can we speak Hindi?". */
  ofCourse: string;
  /** For questions the profile can't answer. */
  askOwner(owner: string): string;
  callbackAgain: string;
  someone: string;
  yourRequest: string;
}

export const LINES: Record<LanguageCode, ScriptLines> = {
  en: {
    ask: {
      job: () => "What do you need done?",
      area: () => "Where is the job?",
      urgency: () => "How soon do you need it done?",
      name: () => "What's your name?",
      callbackTime: (owner) => `When is a good time for ${owner} to call you back?`,
    },
    thanks: "Got it.",
    hours: (hours) => `Here are our hours: ${hours}.`,
    hoursUnknown: (owner) => `${owner} can tell you the opening hours.`,
    price: (service, price) => `For ${service.toLowerCase()}, it's ${price}.`,
    visitPrice: (price) => `A visit is ${price}.`,
    thatPrice: (price) => `That's ${price}.`,
    workPrice: (owner) => `${owner} will confirm the price of the work itself.`,
    isAi: (owner) => `Yes, I'm an AI assistant. I take the details for ${owner}.`,
    ofCourse: "Of course.",
    askOwner: (owner) => `${owner} can answer that when you talk.`,
    callbackAgain: "Does the plan work for you?",
    someone: "A caller",
    yourRequest: "your request",
  },
  hi: {
    ask: {
      job: () => "क्या काम करवाना है?",
      area: () => "काम किस जगह पर है?",
      urgency: () => "यह काम कब तक चाहिए?",
      name: () => "आपका नाम क्या है?",
      callbackTime: () => "आपको कॉल करने का सही समय क्या रहेगा?",
    },
    thanks: "ठीक है।",
    hours: (hours) => `काम का समय है: ${hours}।`,
    hoursUnknown: (owner) => `काम का समय आपको ${owner} से पता चल जाएगा।`,
    price: (service, price) => `${service} का दाम ${price} है।`,
    visitPrice: (price) => `विज़िट का दाम ${price} है।`,
    thatPrice: (price) => `इसका दाम ${price} है।`,
    workPrice: (owner) => `बाकी काम का दाम आपको ${owner} से पता चलेगा।`,
    isAi: (owner) => `जी, यह AI सहायक है। आपकी जानकारी ${owner} तक पहुँचाई जाती है।`,
    ofCourse: "जी, बिल्कुल।",
    askOwner: (owner) => `इसका जवाब आपको ${owner} से मिल जाएगा।`,
    callbackAgain: "क्या यह आपके लिए ठीक रहेगा?",
    someone: "एक कॉलर",
    yourRequest: "आपका काम",
  },
  es: {
    ask: {
      job: () => "¿Qué trabajo necesita?",
      area: () => "¿Dónde es el trabajo?",
      urgency: () => "¿Para cuándo lo necesita?",
      name: () => "¿Cómo se llama?",
      callbackTime: (owner) => `¿A qué hora le conviene que ${owner} le llame?`,
    },
    thanks: "Entendido.",
    hours: (hours) => `Nuestro horario es: ${hours}.`,
    hoursUnknown: (owner) => `${owner} le puede decir el horario.`,
    price: (service, price) => `${service} cuesta ${price}.`,
    visitPrice: (price) => `La visita cuesta ${price}.`,
    thatPrice: (price) => `Eso cuesta ${price}.`,
    workPrice: (owner) => `${owner} le confirmará el precio del trabajo en sí.`,
    isAi: (owner) => `Sí, soy un asistente de inteligencia artificial. Tomo los datos para ${owner}.`,
    ofCourse: "Claro que sí.",
    askOwner: (owner) => `Eso se lo puede responder ${owner} cuando hablen.`,
    callbackAgain: "¿Le parece bien el plan?",
    someone: "Una persona",
    yourRequest: "su solicitud",
  },
};

export interface NoteLines {
  calledAbout(who: string, job: string): string;
  noDetails: string;
  where(area: string): string;
  name(name: string): string;
  phone(number: string): string;
  urgency: Record<Urgency, string>;
  callAt(time: string): string;
  spoke: Record<LanguageCode, string>;
}

/** Fixed wording for the owner's notes. The caller's own words are quoted as they were said. */
export const NOTES: Record<LanguageCode, NoteLines> = {
  en: {
    calledAbout: (who, job) => `${who} called and said: "${job}".`,
    noDetails: "Someone called but didn't say what they need.",
    where: (area) => `Where: "${area}".`,
    name: (name) => `Name: ${name}.`,
    phone: (number) => `They gave this number: ${number}.`,
    urgency: { emergency: "This is urgent.", soon: "They need it soon.", flexible: "They're not in a hurry.", unknown: "" },
    callAt: (time) => `Good time to call back: "${time}".`,
    spoke: { en: "They spoke English.", hi: "They spoke Hindi.", es: "They spoke Spanish." },
  },
  hi: {
    calledAbout: (who, job) => `${who} की कॉल आई। उनके शब्द: "${job}"।`,
    noDetails: "एक कॉल आई, लेकिन काम के बारे में कुछ नहीं बताया गया।",
    where: (area) => `जगह: "${area}"।`,
    name: (name) => `नाम: ${name}।`,
    phone: (number) => `यह नंबर दिया: ${number}।`,
    urgency: { emergency: "यह बहुत ज़रूरी है।", soon: "काम जल्दी चाहिए।", flexible: "कोई जल्दी नहीं है।", unknown: "" },
    callAt: (time) => `कॉल करने का सही समय: "${time}"।`,
    spoke: { en: "बातचीत अंग्रेज़ी में हुई।", hi: "बातचीत हिंदी में हुई।", es: "बातचीत स्पैनिश में हुई।" },
  },
  es: {
    calledAbout: (who, job) => `${who} llamó y dijo: "${job}".`,
    noDetails: "Alguien llamó, pero no dijo qué necesita.",
    where: (area) => `Lugar: "${area}".`,
    name: (name) => `Nombre: ${name}.`,
    phone: (number) => `Dio este número: ${number}.`,
    urgency: { emergency: "Es urgente.", soon: "Lo necesita pronto.", flexible: "No tiene prisa.", unknown: "" },
    callAt: (time) => `Buena hora para llamar: "${time}".`,
    spoke: { en: "Habló en inglés.", hi: "Habló en hindi.", es: "Habló en español." },
  },
};
