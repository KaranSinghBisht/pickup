import { detectEmergency, normalise, wholeWords, type Turn, type Urgency } from "@pickup/core";
import { asideIn, isGoodbye, isGreeting } from "./asides.js";
import { SLOTS, type Slot } from "./lines.js";

export interface Intake {
  answers: Partial<Record<Slot, string>>;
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

const LEAD_INS: Partial<Record<Slot, RegExp>> = {
  name: /^(?:(?:hi|yes|ok|okay|sure|जी|sí)[, ]+)?(?:my name is|my name's|the name's|i'm|i am|it's|this is|मेरा नाम|मैं|me llamo|mi nombre es|soy)\s+/iu,
  area: /^(?:(?:it's|it is|we're|i'm|i am|estoy|está|es)\s+)?(?:in|at|on|near|en)\s+/iu,
};

function clean(slot: Slot, text: string): string {
  const trimmed = text.trim().replace(LEAD_INS[slot] ?? /^$/, "").replace(/[\s.,!।]+$/u, "");
  const bare = slot === "name" ? trimmed.replace(/\s+(?:है|हूँ|हूं|here|speaking)$/u, "") : trimmed;
  return bare.slice(0, slot === "name" ? 60 : 300);
}

function isJobToo(text: string): boolean {
  return text.trim().split(/\s+/).length >= WORDS_FOR_A_JOB;
}

function fills(slot: Slot | null, text: string): slot is Slot {
  if (!slot || isGreeting(text) || isGoodbye(text)) return false;
  const aside = asideIn(text);
  // "Can you fix my tap?" is a question, but it's also the job.
  return aside === null || (slot === "job" && (aside === "other" || isJobToo(text)));
}

/** Reads what the caller has told us so far straight from the transcript. */
export function readIntake(history: readonly Turn[]): Intake {
  const answers: Intake["answers"] = {};
  const asks = new Map<Slot, number>([["job", 1]]);
  let asked: Slot | null = "job";
  let tookLast = false;
  const nextSlot = () => SLOTS.find((slot) => !answers[slot] && (asks.get(slot) ?? 0) < MAX_ASKS) ?? null;

  for (const turn of history) {
    if (turn.who === "agent") {
      if (turn.source === "fixed") continue;
      asked = slotAsked(turn, nextSlot());
      if (asked) asks.set(asked, (asks.get(asked) ?? 0) + 1);
      continue;
    }
    if (detectEmergency(turn.text)) answers.urgency ??= turn.text;
    const slot: Slot | null = asked ?? (answers.job ? null : "job");
    tookLast = fills(slot, turn.text);
    if (fills(slot, turn.text)) answers[slot] = clean(slot, turn.text);
    asked = null;
  }
  return { answers, next: nextSlot(), tookLast };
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
