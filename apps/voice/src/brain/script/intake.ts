import { detectEmergency, normalise, wholeWords, type Turn, type Urgency } from "@pickup/core";
import { asideIn } from "./asides.js";
import { hear, type Heard } from "./heard.js";
import { SLOTS, type Slot } from "./lines.js";
import { nameFromAnswer } from "./names.js";

export interface Intake {
  answers: Partial<Record<Slot, string>>;
  /** A phone number they gave, as they said it. */
  phone: string | null;
  /** The next thing to ask, or null when there's nothing left to ask. */
  next: Slot | null;
  /** True when the caller's latest words were taken as an answer. */
  tookLast: boolean;
}

/** Callers who keep asking their own questions get asked again, but not for ever. */
const MAX_ASKS = 4;
const WORDS_FOR_A_JOB = 6;

/** Which detail an agent turn asked for. Works for the model's wording too. */
const ASKED: [Slot, RegExp][] = [
  ["callbackTime", wholeWords("call you back|call you|time to call|reach you|कॉल करने|कॉल करें|le llame|llamarle|devolverle la llamada")],
  ["name", wholeWords("your name|who am i speaking|नाम|se llama|su nombre")],
  ["urgency", wholeWords("how soon|how urgent|when do you need|by when|कब तक|कितनी जल्दी|para cuándo|qué tan urgente")],
  ["area", wholeWords("where|address|which area|part of town|किस जगह|कहाँ|कहां|पता|इलाके|dónde|dirección|zona")],
  ["job", wholeWords("need done|help you|can we help|what's the problem|क्या काम|qué trabajo|podemos ayudarle|qué necesita")],
];

function slotAsked(turn: Turn, fallback: Slot | null): Slot | null {
  if (turn.interrupted) return fallback;
  const words = normalise(turn.text);
  if (!words.includes("?")) return null;
  const lastQuestion = words.split(/(?<=[.!।])\s+/).filter((part) => part.includes("?")).at(-1) ?? words;
  return ASKED.find(([, pattern]) => pattern.test(lastQuestion))?.[0] ?? null;
}

const PLACE_LEAD_IN = /^(?:(?:it's|it is|we're|i'm|i am|i live|estoy|estamos|está|es|vivo)\s+)?(?:in|at|on|en)\s+/iu;
const HINDI_PLACE_START = /^(?:मैं|हम)\s+(?=.+\s(?:में|पर)(?:\s|$))/u;
const HINDI_PLACE_END = /\s+(?:में|पर)(?:\s+(?:रहत[ाेी]\s+)?(?:है|हैं|हूँ|हूं))?$/u;
/** Says where they are, whatever we asked: "I'm at …", but not "I'm in a hurry". */
const SAYS_PLACE = /^(?:i'm|i am|we're|i live|estoy|estamos|vivo)\s+(?:in|at|on|near|en)\s+(?!(?:a|an|the|un|una)\s+(?:hurry|rush|meeting|apuro|reunión))/iu;
const SAYS_PLACE_HINDI = /^(?:मैं|हम)\s+(?!(?:बहुत\s+)?(?:जल्दी|मीटिंग|परेशानी)\s).+\s(?:में|पर)\s+(?:रहत[ाेी]\s+)?(?:हूँ|हूं|हैं)$/u;
/** They can't or won't say, so asking again would only annoy them. */
const NO_ANSWER =
  /^(?:(?:i'd |i would )?(?:rather|prefer) not(?: to)?(?: say)?|(?:i )?(?:don't|do not) (?:know|want to say)|(?:i'm )?not sure|prefiero no decir\p{L}*|no (?:lo )?sé|no quiero decir\p{L}*|(?:मुझे )?(?:पता|मालूम) नहीं|नहीं बताना(?: है)?)$/iu;

const capitalise = (text: string) => text.replace(/^([¿¡"\s]*)(\p{L})/u, (_, marks: string, letter: string) => marks + letter.toUpperCase());

/** The answer as it will be shown to the owner, or null when it can't be one. */
function answerFor(slot: Slot, said: string): string | null {
  const text = said.replace(/[\s.,!।]+$/u, "");
  if (slot === "name") return nameFromAnswer(text);
  const place = slot === "area" ? text.replace(PLACE_LEAD_IN, "").replace(HINDI_PLACE_START, "").replace(HINDI_PLACE_END, "") : text;
  return (slot === "job" ? capitalise(place) : place).slice(0, 300) || null;
}

function isJobToo(text: string): boolean {
  return text.trim().split(/\s+/).length >= WORDS_FOR_A_JOB;
}

/** Whether these words answer a question at all, or only ask one of their own. */
function answers(slot: Slot, text: string): boolean {
  const aside = asideIn(text);
  // "Can you fix my tap?" is a question, but it's also the job.
  return aside === null || (slot === "job" && (aside === "other" || isJobToo(text)));
}

/** Where to file what was said: usually under what we asked, but not always. */
function slotFor(asked: Slot | null, heard: Heard, isDanger: boolean, known: Intake["answers"]): Slot | null {
  if (!heard.rest) return null;
  // Danger can be the reason for the call. It's never someone's address or name.
  if (isDanger) return known.job ? null : "job";
  const slot = asked ?? (known.job ? null : "job");
  const words = heard.rest.replace(/[\s.,!।]+$/u, "");
  const isPlace = !known.area && (SAYS_PLACE.test(words) || SAYS_PLACE_HINDI.test(words));
  if (slot && slot !== "job" && isPlace) return "area";
  return slot === "name" && heard.name ? null : slot;
}

/** Reads what the caller has told us so far straight from the transcript. */
export function readIntake(history: readonly Turn[]): Intake {
  const known: Intake["answers"] = {};
  const asks = new Map<Slot, number>([["job", 1]]);
  let phone: string | null = null;
  let asked: Slot | null = "job";
  let tookLast = false;
  const nextSlot = () => SLOTS.find((slot) => !known[slot] && (asks.get(slot) ?? 0) < MAX_ASKS) ?? null;

  for (const turn of history) {
    if (turn.who === "agent") {
      if (turn.source === "fixed") continue;
      asked = slotAsked(turn, nextSlot());
      if (asked) asks.set(asked, (asks.get(asked) ?? 0) + 1);
      continue;
    }
    const heard = hear(turn.text);
    const isDanger = detectEmergency(turn.text) !== null;
    if (isDanger) known.urgency ??= turn.text;
    if (heard.name) known.name = heard.name;
    phone = heard.phone ?? phone;
    const slot = slotFor(asked, heard, isDanger, known);
    const declined = NO_ANSWER.test(heard.rest);
    if (declined && asked) asks.set(asked, MAX_ASKS);
    const answer = slot && !declined && answers(slot, heard.rest) ? answerFor(slot, heard.rest) : null;
    if (slot && answer) known[slot] = answer;
    tookLast = answer !== null || heard.name !== null || heard.phone !== null;
    asked = null;
  }
  return { answers: known, phone, next: nextSlot(), tookLast };
}

const SOON = wholeWords(
  "today|tonight|now|asap|urgent|urgently|right away|soon|immediately|tomorrow|this week|आज|अभी|जल्दी|तुरंत|कल|hoy|ahora|urgente|pronto|mañana|cuanto antes|esta semana",
);
const FLEXIBLE = wholeWords(
  "whenever|no rush|no hurry|not urgent|any ?time|next month|next week|flexible|जब भी|कोई जल्दी नहीं|आराम से|अगले|sin prisa|cuando pueda|cuando puedan|próxim[oa]",
);

export function urgencyFrom(answer: string | undefined): Urgency {
  if (!answer) return "unknown";
  if (detectEmergency(answer)) return "emergency";
  const words = normalise(answer);
  if (FLEXIBLE.test(words)) return "flexible";
  return SOON.test(words) ? "soon" : "unknown";
}
