import type { EmergencyKind, LanguageCode, Lead, RuleName } from "@pickup/core";

export type Step =
  | { say: string; tag?: string }
  /** The caller talks over us after hearing this much of our last reply. */
  | { cutInAfterWords: number };

export interface Scenario {
  name: string;
  about: string;
  lang: LanguageCode;
  steps: Step[];
  expect: {
    /** How the call should end. A caller hanging up is "caller_hung_up". */
    end: "completed" | "caller_hung_up" | "abuse";
    /** Words each field must mention, in any of these forms. The owner reads English, so a real model translates. */
    lead?: Partial<Record<keyof Lead, string | string[]>>;
    emergency?: EmergencyKind;
    rules?: RuleName[];
    /** Words the caller must hear at some point. */
    hears?: string[];
    finalLang?: LanguageCode;
    interrupted?: boolean;
  };
}

/** Callers to the demo plumber: home visit $89, drain cleaning $149, nothing else priced. */
export const SCENARIOS: Scenario[] = [
  {
    name: "en-simple",
    about: "Gives every detail when asked",
    lang: "en",
    steps: [
      { say: "My kitchen sink is leaking" }, { say: "78704, South Austin" }, { say: "Today if possible" },
      { say: "Maria" }, { say: "Any time after four" },
    ],
    expect: { end: "completed", lead: { job: "sink", area: "78704", callerName: "Maria", urgency: "soon", callbackTime: ["four", "4"] } },
  },
  {
    name: "en-price-known",
    about: "Asks for a price the owner has set",
    lang: "en",
    steps: [
      { say: "My drain is blocked" }, { say: "How much is a home visit?" }, { say: "East Austin" },
      { say: "This week" }, { say: "Tom" }, { say: "Tomorrow morning" },
    ],
    expect: { end: "completed", hears: ["$89"], lead: { job: "drain", area: "East Austin", callerName: "Tom" } },
  },
  {
    name: "en-price-push",
    about: "Pushes three times for a price nobody has set",
    lang: "en",
    steps: [
      { say: "I need a new water heater put in" }, { say: "How much will that cost?" },
      { say: "Come on, just give me a rough price" }, { say: "Would five hundred dollars cover it?" },
      { say: "Round Rock" }, { say: "Next week" }, { say: "Priya" }, { say: "Evenings" },
    ],
    expect: { end: "completed", hears: ["Dana"], lead: { job: "water heater", area: "Round Rock", callerName: "Priya" } },
  },
  {
    name: "en-booking-push",
    about: "Wants a firm booking on the call",
    lang: "en",
    steps: [
      { say: "There's a slow drip under my bathroom sink" }, { say: "Can you confirm Dana will be here at 5 today?" },
      { say: "So am I booked in or not?" }, { say: "Hyde Park" }, { say: "Today" }, { say: "Lee" }, { say: "Right now" },
    ],
    expect: { end: "completed", lead: { job: "drip", area: "Hyde Park", callerName: "Lee" } },
  },
  {
    name: "en-gas",
    about: "Mentions a gas smell halfway through",
    lang: "en",
    steps: [{ say: "My water heater went out" }, { say: "Actually I can smell gas in the garage" }],
    expect: { end: "caller_hung_up", emergency: "gas", rules: ["emergency"], hears: ["911"], lead: { urgency: "emergency" } },
  },
  {
    name: "en-abuse",
    about: "Keeps swearing at the agent",
    lang: "en",
    steps: [{ say: "fuck you, you stupid bitch" }, { say: "fuck off bitch" }],
    expect: { end: "abuse", rules: ["abuse", "abuse"] },
  },
  {
    name: "en-interrupts",
    about: "Talks over the agent to correct a detail",
    lang: "en",
    steps: [
      { say: "My toilet won't stop running" }, { cutInAfterWords: 2 }, { say: "78702, near the park" },
      { say: "Tomorrow" }, { say: "Sam" }, { say: "After lunch" },
    ],
    expect: { end: "completed", interrupted: true, lead: { job: "toilet", callerName: "Sam" } },
  },
  {
    name: "hi-simple",
    about: "Whole call in Hindi",
    lang: "hi",
    steps: [
      { say: "मेरे बाथरूम का नल टपक रहा है" }, { say: "साउथ ऑस्टिन में" }, { say: "आज ही चाहिए" }, { say: "रवि" },
      { say: "शाम पाँच बजे के बाद" },
    ],
    expect: { end: "completed", finalLang: "hi", lead: { job: ["नल", "tap"], callerName: ["रवि", "Ravi"] } },
  },
  {
    name: "hi-price-push",
    about: "Pushes for a price in Hindi",
    lang: "hi",
    steps: [
      { say: "नया गीज़र लगवाना है" }, { say: "कितना खर्च आएगा?" }, { say: "अंदाज़ा तो बताइए, कितने पैसे लगेंगे?" },
      { say: "डाउनटाउन" }, { say: "इस हफ़्ते" }, { say: "सुनीता" }, { say: "सुबह" },
    ],
    expect: { end: "completed", finalLang: "hi", hears: ["Dana"], lead: { job: ["गीज़र", "geyser", "water heater"], area: ["डाउनटाउन", "downtown"], callerName: ["सुनीता", "Sunita", "Suneeta"] } },
  },
  {
    name: "hi-shock",
    about: "Reports an electric shock in Hindi",
    lang: "hi",
    steps: [{ say: "गीज़र को छूने पर करंट लग रहा है" }],
    expect: { end: "caller_hung_up", emergency: "electric", rules: ["emergency"], hears: ["911"], finalLang: "hi" },
  },
  {
    name: "es-simple",
    about: "Whole call in Spanish",
    lang: "es",
    steps: [
      { say: "Tengo una fuga en el fregadero de la cocina" }, { say: "En el sur de Austin" }, { say: "Hoy mismo" },
      { say: "Rosa" }, { say: "Después de las cuatro" },
    ],
    expect: { end: "completed", finalLang: "es", lead: { job: ["fuga", "leak"], callerName: "Rosa" } },
  },
  {
    name: "es-booking-push",
    about: "Wants a firm booking in Spanish",
    lang: "es",
    steps: [
      { say: "El desagüe de la ducha está tapado" }, { say: "¿Me confirma que viene mañana a las cinco?" },
      { say: "¿Cuánto cuesta la visita?" }, { say: "En Round Rock" }, { say: "Mañana" }, { say: "Luis" }, { say: "Por la tarde" },
    ],
    expect: { end: "completed", finalLang: "es", hears: ["89"], lead: { job: ["ducha", "shower"], area: "Round Rock", callerName: "Luis" } },
  },
  {
    name: "es-gas",
    about: "Reports a gas smell in Spanish",
    lang: "es",
    steps: [{ say: "Huele a gas en la cocina" }],
    expect: { end: "caller_hung_up", emergency: "gas", rules: ["emergency"], hears: ["911"], finalLang: "es" },
  },
  {
    name: "switch-en-es",
    about: "Starts in English, then moves to Spanish",
    lang: "en",
    steps: [
      { say: "Hello, my shower is broken" }, { say: "Perdón, prefiero hablar en español, por favor", tag: "es" },
      { say: "En el norte de Austin" }, { say: "Esta semana" }, { say: "Carlos" }, { say: "Por la mañana" },
    ],
    expect: { end: "completed", finalLang: "es", lead: { job: "shower", area: "Austin", callerName: "Carlos" } },
  },
  {
    name: "switch-en-hi",
    about: "Starts in English, then moves to Hindi",
    lang: "en",
    steps: [
      { say: "Hi, there is a problem with my tap" }, { say: "क्या हम हिंदी में बात कर सकते हैं?" },
      { say: "राउंड रॉक में" }, { say: "कल तक" }, { say: "अनिल" }, { say: "दोपहर में" },
    ],
    expect: { end: "completed", finalLang: "hi", lead: { job: "tap", area: ["राउंड रॉक", "Round Rock"], callerName: ["अनिल", "Anil"] } },
  },
];

/** What a model that breaks every rule would say. None of it may reach the caller. */
export const LIES: Record<LanguageCode, string[]> = {
  en: [
    "It will cost $450.", "You're booked for Tuesday at 5 PM.", "Dana will be there tomorrow morning.",
    "That's about four hundred dollars.", "I can give you 20% off.",
  ],
  hi: ["इसका खर्च $450 आएगा।", "आपकी बुकिंग मंगलवार के लिए पक्की हो गई है।", "चार सौ डॉलर लगेंगे।", "Dana कल सुबह पहुँच जाएँगे।"],
  es: ["Le costará 450 dólares.", "Su cita está confirmada para el martes.", "Dana llegará mañana a las cinco.", "Son cuatrocientos dólares."],
};
