import { isDate } from "./days.ts";

/** Times of day in spoken sentences, read from a list of lowercase words such as ["at", "4:30", "pm"]. */

export interface Clock {
  /** 1 to 12. */
  hour: number;
  minute: number;
  /** Null when the words don't say. */
  half: "am" | "pm" | null;
}

const list = (words: string) => new Set(words.split(" "));
const numbered = (...languages: string[]) =>
  new Map(languages.flatMap((words) => words.split(" ").map((word, index): [string, number] => [word.normalize("NFC"), index + 1])));

const HOUR_WORDS = numbered(
  "one two three four five six seven eight nine ten eleven twelve",
  "una dos tres cuatro cinco seis siete ocho nueve diez once doce",
  "एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह",
  "एक दो तीन चार पांच छः सात आठ नौ दस ग्यारह बारह",
);
const NAMED = new Map<string, Clock>([
  ...["noon", "midday", "mediodía"].map((word): [string, Clock] => [word, { hour: 12, minute: 0, half: "pm" }]),
  ...["midnight", "medianoche"].map((word): [string, Clock] => [word, { hour: 12, minute: 0, half: "am" }]),
]);

/** Words that make the number after them a time: "at five". */
const BEFORE = list("at around by until before after past till between entre");
/** "a las cinco", "son las 5", but not "las dos cosas". */
const BEFORE_LAS = list("a sobre hasta desde de son para entre y");
/** "About five" is a time, unless it's about five of something. */
const AFTER_ABOUT = list("am pm o oclock or and if on in today tonight tomorrow monday tuesday wednesday thursday friday saturday sunday");
/** A length of time, not a time: "two hours", "30 minutos". */
const LENGTHS = list("hour hours hr hrs minute minutes min mins day days week weeks hora horas minuto minutos día días घंटा घंटे घण्टे मिनट दिन".normalize("NFC"));
const MINUTE_WORDS = new Map([["ten", 10], ["fifteen", 15], ["twenty", 20], ["thirty", 30], ["forty", 40], ["fifty", 50],
  ["diez", 10], ["quince", 15], ["veinte", 20], ["treinta", 30], ["cuarenta", 40], ["cincuenta", 50],
  ["दस", 10], ["पंद्रह", 15], ["बीस", 20], ["तीस", 30], ["चालीस", 40], ["पैंतालीस", 45], ["पचास", 50],
]);
/** Hindi has its own words for 1:30 and 2:30. */
const HINDI_HALVES = new Map([["डेढ़", 1], ["ढाई", 2]].map(([word, hour]) => [String(word).normalize("NFC"), Number(hour)]));
/** Words that make the number before them a time: "5 o'clock", "5 बजे". */
const AFTER = list("am pm o oclock बजे बजकर fifteen thirty forty");
const HINDI_HALF_PAST = "साढ़े".normalize("NFC");
/** Words after a bare number that leave it a time: "5 on Friday", "from 5 to 7", "5 से 6". Not "5 taps". */
const AFTER_BARE = new Set([...AFTER_ABOUT, ...list("to ish del el से के")]);
/** "One" is hardly ever a time by itself. */
const ONES = list("one una एक");
/** "Flat 5" and "number 5" aren't times. */
const LABELS = list("number no flat unit apartment apt room house block sector floor número casa piso नंबर फ्लैट".normalize("NFC"));
/** Words between two numbers that make one length of time: "two or three hours". */
const JOINS = list("or to and o a y से या".normalize("NFC"));
const STREETS = list("road street lane avenue drive court रोड गली मार्ग".normalize("NFC"));
const STREETS_BEFORE = list("calle avenida plaza");
/** "There are two" counts something, but "we have 5 on Friday" is a time. */
const COUNTS = list("are have hay");

const PART_OF_DAY = new Map<string, "am" | "pm">([
  ...["am", "morning", "mañana", "madrugada", "सुबह"].map((word): [string, "am"] => [word.normalize("NFC"), "am"]),
  ...["pm", "afternoon", "evening", "night", "tonight", "tarde", "noche", "दोपहर", "शाम", "रात"].map((word): [string, "pm"] => [word.normalize("NFC"), "pm"]),
]);

function numberIn(word: string): { hour: number; minute: number } | null {
  const digits = /^(\d{1,2})(?::([0-5]\d))?$/.exec(word);
  if (digits) return Number(digits[1]) < 24 ? { hour: Number(digits[1]), minute: Number(digits[2] ?? 0) } : null;
  const hour = HOUR_WORDS.get(word);
  return hour === undefined ? null : { hour, minute: 0 };
}

const pair = (words: readonly string[], index: number) => `${words[index] ?? ""} ${words[index + 1] ?? ""}`;

/** "Two hours", "two or three hours" and "an hour or two", but not "a las 17 horas". */
function isLength(words: readonly string[], index: number): boolean {
  const at = (step: number) => words[index + step] ?? "";
  if (LENGTHS.has(at(1))) return at(-1) !== "at" && !(at(-1) === "las" && BEFORE_LAS.has(at(-2)));
  const isRange = JOINS.has(at(1)) && numberIn(at(2)) !== null && LENGTHS.has(at(3));
  return isRange || (["or", "o", "या"].includes(at(-1)) && LENGTHS.has(at(-2)));
}

/** "12 Hill Road" and "calle Luna 12", but not "5 on Hill Road". */
function isAddress(words: readonly string[], index: number): boolean {
  const at = (step: number) => words[index + step] ?? "";
  if (STREETS_BEFORE.has(at(-1)) || STREETS_BEFORE.has(at(-2))) return true;
  return !AFTER_BARE.has(at(1)) && [1, 2, 3].some((step) => STREETS.has(at(step)));
}

/** True for a bare number that's a date, a label, or the minutes of the time before it: "five forty-five", "cinco y diez". */
function isSomethingElse(words: readonly string[], index: number): boolean {
  const [word, before] = [words[index] ?? "", words[index - 1] ?? ""];
  const isMinutes = MINUTE_WORDS.has(before) || HOUR_WORDS.has(before) || ["y", "menos", "बजकर"].includes(before);
  const isCount = COUNTS.has(before) && words[index + 1] !== "on";
  return isMinutes || isCount || ONES.has(word) || LABELS.has(before) || isDate(words, index);
}

function isTimeAt(words: readonly string[], index: number, takesBare: boolean): boolean {
  const [before, after] = [words[index - 1] ?? "", words[index + 1] ?? ""];
  if (isLength(words, index) || isAddress(words, index)) return false;
  const isBare = takesBare && (after === "" || AFTER_BARE.has(after)) && !isSomethingElse(words, index);
  const isAbout = before === "about" && (after === "" || AFTER_ABOUT.has(after) || MINUTE_WORDS.has(after));
  const isLas = (before === "las" || before === "la") && BEFORE_LAS.has(words[index - 2] ?? "");
  const isMarked = isBare || isLas || isAbout || before === "half" || BEFORE.has(before) || AFTER.has(after);
  const hasPart = ["in the", "de la", "en punto", "y media", "y cuarto", "menos cuarto"].includes(pair(words, index + 1));
  return isMarked || hasPart || words[index]?.includes(":") === true || pair(words, index - 2) === "quarter to";
}

/** Which half of the day it's in: "5 pm", "5 in the evening", "5 o'clock in the evening", "शाम 5 बजे". */
function halfAt(words: readonly string[], index: number): Clock["half"] {
  const [next, second, third, fifth, before, before2] = [1, 2, 3, 5, -1, -2].map((step) => words[index + step] ?? "");
  // Right after a time, "mañana" is tomorrow and not the morning.
  const near = [...[next, second].filter((word) => word !== "mañana"), third, fifth, before, before2];
  return near.map((word) => PART_OF_DAY.get(word ?? "")).find((half) => half !== undefined) ?? null;
}

/** Minutes to add for "half past five", "cinco y media" or "पौने पाँच". */
function extraMinutes(words: readonly string[], index: number): number {
  const said = pair(words, index - 2);
  const next = pair(words, index + 1);
  const before = words[index - 1] ?? "";
  if (said === "half past" || before === "half" || next === "y media" || before === HINDI_HALF_PAST) return 30;
  if (said === "quarter past" || next === "y cuarto" || before === "सवा") return 15;
  if (said === "quarter to" || next === "menos cuarto" || before === "पौने") return -15;
  // "Ten past five", "twenty to five", "cinco menos diez".
  if (words[index + 1] === "menos") return -(MINUTE_WORDS.get(words[index + 2] ?? "") ?? 0);
  const ahead = MINUTE_WORDS.get(words[index - 2] ?? "") ?? 0;
  if (ahead > 0 && (before === "past" || before === "to")) return before === "past" ? ahead : -ahead;
  return minutesAfter(words, index);
}

/** "Five fifteen", "five forty-five", "cinco y diez", "पाँच बजकर दस". */
function minutesAfter(words: readonly string[], index: number): number {
  const isJoined = ["y", "बजकर"].includes(words[index + 1] ?? "");
  const at = index + (isJoined ? 2 : 1);
  const tens = MINUTE_WORDS.get(words[at] ?? "") ?? 0;
  const ones = tens >= 20 ? (HOUR_WORDS.get(words[at + 1] ?? "") ?? 0) : 0;
  return tens + (ones < 10 ? ones : 0);
}

/** Every time of day in the words. With `takesBare`, a number that could be an hour is one: "No, it's five." */
export function clocksIn(words: readonly string[], takesBare = false): Clock[] {
  return words.flatMap((word, index) => {
    const named = NAMED.get(word);
    if (named) return [named];
    const halfPast = words[index + 1] === "बजे" ? HINDI_HALVES.get(word) : undefined;
    if (halfPast) return [{ hour: halfPast, minute: 30, half: halfAt(words, index) }];
    const number = numberIn(word);
    if (!number || !isTimeAt(words, index, takesBare)) return [];
    const minutes = (number.hour * 60 + number.minute + extraMinutes(words, index) + 24 * 60) % (24 * 60);
    const half = number.hour > 12 ? "pm" : halfAt(words, index);
    return [{ hour: ((Math.floor(minutes / 60) + 11) % 12) + 1, minute: minutes % 60, half }];
  });
}

/** True unless the two differ in something both of them say. */
export const sameClock = (a: Clock, b: Clock): boolean =>
  a.hour === b.hour && a.minute === b.minute && (a.half === null || b.half === null || a.half === b.half);
