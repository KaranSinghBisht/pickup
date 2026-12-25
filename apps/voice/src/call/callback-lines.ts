import { LANGUAGES, type BusinessProfile, type DecisionKind, type LanguageCode } from "@pickup/core";
import { tidyEnds } from "../text.js";

interface CallbackLines {
  hello(business: string, owner: string, job: string): string;
  plan: Record<DecisionKind, (owner: string, when: string | null) => string>;
  agreed(owner: string): string;
  whenInstead: string;
  passOn(owner: string): string;
  /** Said to what sounds like voicemail. A person who hears it can still speak up. */
  recording: string;
}

/** Fixed lines for phoning a customer back. Hindi avoids assuming the owner's gender. */
export const CALLBACK_LINES: Record<LanguageCode, CallbackLines> = {
  en: {
    hello: (business, owner, job) =>
      `Hi, this is ${owner}'s AI assistant calling from ${business}, and this call is transcribed. It's about your call: ${job}.`,
    plan: {
      accept: (owner, when) =>
        when
          ? `${owner} can take the job and plans to come on ${when}. Does that work for you?`
          : `${owner} can take the job and will call you to agree a time. Is that okay?`,
      call_back: (owner, when) =>
        when ? `${owner} will phone you on ${when}. Does that work for you?` : `${owner} will phone you soon. Is that okay?`,
      decline: (owner) => `I'm sorry, ${owner} can't take this one on. Thank you for calling. Is there anything you'd like me to pass on?`,
    },
    agreed: (owner) => `Great, I'll let ${owner} know. Goodbye.`,
    whenInstead: "No problem. When would suit you better?",
    passOn: (owner) => `Thank you, I'll pass that on to ${owner}. Goodbye.`,
    recording: "It sounds like I've reached a recording, so I'll hang up now. Goodbye.",
  },
  hi: {
    hello: (business, owner, job) =>
      `नमस्ते, यह ${business} से ${owner} के AI सहायक की कॉल है, और यह कॉल लिखी जा रही है। यह आपकी कॉल के बारे में है: ${job}।`,
    plan: {
      accept: (owner, when) =>
        when
          ? `${owner} ने यह काम ले लिया है, और आने का समय ${when} रखा है। क्या यह आपके लिए ठीक रहेगा?`
          : `${owner} ने यह काम ले लिया है, और समय तय करने के लिए आपको कॉल आएगी। क्या यह ठीक रहेगा?`,
      call_back: (owner, when) =>
        when ? `आपको ${owner} की कॉल ${when} आएगी। क्या यह समय ठीक रहेगा?` : `आपको ${owner} की कॉल जल्दी आएगी। क्या यह ठीक रहेगा?`,
      decline: (owner) => `माफ़ कीजिए, यह काम इस बार नहीं हो पाएगा। कॉल करने के लिए धन्यवाद। क्या ${owner} को कोई संदेश देना है?`,
    },
    agreed: (owner) => `बढ़िया, ${owner} को बता दिया जाएगा। नमस्ते।`,
    whenInstead: "कोई बात नहीं। आपके लिए कौन सा समय ठीक रहेगा?",
    passOn: (owner) => `धन्यवाद, यह बात ${owner} तक पहुँचा दी जाएगी। नमस्ते।`,
    recording: "लगता है यह रिकॉर्ड किया हुआ संदेश है, इसलिए यह कॉल अब ख़त्म की जा रही है। नमस्ते।",
  },
  es: {
    hello: (business, owner, job) =>
      `Hola, soy el asistente de inteligencia artificial de ${owner}, de ${business}, y esta llamada se transcribe. Es sobre su llamada: ${job}.`,
    plan: {
      accept: (owner, when) =>
        when
          ? `${owner} puede hacer el trabajo y piensa ir el ${when}. ¿Le parece bien?`
          : `${owner} puede hacer el trabajo y le llamará para acordar la hora. ¿Le parece bien?`,
      call_back: (owner, when) =>
        when ? `${owner} le llamará el ${when}. ¿Le parece bien?` : `${owner} le llamará pronto. ¿Le parece bien?`,
      decline: (owner) => `Lo siento, ${owner} no puede hacer este trabajo. Gracias por llamar. ¿Quiere dejar algún mensaje?`,
    },
    agreed: (owner) => `Perfecto, le aviso a ${owner}. Adiós.`,
    whenInstead: "No hay problema. ¿Cuándo le vendría mejor?",
    passOn: (owner) => `Gracias, se lo paso a ${owner}. Adiós.`,
    recording: "Parece que es una grabación, así que voy a colgar. Adiós.",
  },
};

/** From here on, "Thursday" could mean the next one, so the date is said too. */
const SIX_DAYS_MS = 6 * 24 * 60 * 60 * 1000;

function clock(at: Date, lang: LanguageCode, timeZone: string): string {
  if (lang !== "hi") {
    const time = new Intl.DateTimeFormat(LANGUAGES[lang].locale, { hour: "numeric", minute: "2-digit", timeZone }).format(at);
    if (lang === "en") return `at ${time}`;
    return time.startsWith("1:") ? `a la ${time}` : `a las ${time}`;
  }
  const parts = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone }).format(at).split(":");
  const [hour = 0, minute = 0] = parts.map(Number);
  const period = hour < 4 || hour >= 20 ? "रात" : hour < 12 ? "सुबह" : hour < 16 ? "दोपहर" : "शाम";
  const minutes = minute === 0 ? "" : `:${String(minute).padStart(2, "0")}`;
  return `${period} ${hour % 12 || 12}${minutes} बजे`;
}

/** A time said the way people say it, in the business's own time zone. */
export function spokenTime(iso: string, lang: LanguageCode, timezone: string, now: Date): string {
  const at = new Date(iso);
  const isFar = at.getTime() - now.getTime() > SIX_DAYS_MS;
  const day: Intl.DateTimeFormatOptions = isFar ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "long" };
  const date = new Intl.DateTimeFormat(LANGUAGES[lang].locale, { ...day, timeZone: timezone }).format(at);
  return `${date} ${clock(at, lang, timezone)}`;
}

export interface CallbackOpening {
  hello: string;
  plan: string;
}

export function callbackOpening(input: {
  profile: BusinessProfile;
  lang: LanguageCode;
  decision: DecisionKind;
  when: string | null;
  job: string;
  now: Date;
}): CallbackOpening {
  const { profile, lang, decision, when, job, now } = input;
  const lines = CALLBACK_LINES[lang];
  const time = when ? spokenTime(when, lang, profile.timezone, now) : null;
  const shortJob = job.replace(/[\s.।]+$/u, "").slice(0, 160);
  return {
    hello: tidyEnds(lines.hello(profile.name, profile.ownerName, shortJob)),
    plan: tidyEnds(lines.plan[decision](profile.ownerName, time)),
  };
}
