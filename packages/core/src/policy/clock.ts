/** Times of day and dates in spoken sentences, read from a list of lowercase words such as ["at", "4:30", "pm"]. */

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
const BEFORE = list("at around by until before after about past till");
/** "a las cinco", "son las 5", but not "las dos cosas". */
const BEFORE_LAS = list("a sobre hasta desde de son para");
/** Words that make the number before them a time: "5 o'clock", "5 बजे". */
const AFTER = list("am pm o oclock बजे बजकर thirty");
const HINDI_HALF_PAST = "साढ़े".normalize("NFC");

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

function isTimeAt(words: readonly string[], index: number): boolean {
  const before = words[index - 1] ?? "";
  const isLas = (before === "las" || before === "la") && BEFORE_LAS.has(words[index - 2] ?? "");
  const isMarked = isLas || BEFORE.has(before) || AFTER.has(words[index + 1] ?? "");
  const hasPart = ["in the", "de la", "en punto", "y media", "y cuarto", "menos cuarto"].includes(pair(words, index + 1));
  return isMarked || hasPart || words[index]?.includes(":") === true || pair(words, index - 2) === "quarter to";
}

/** Which half of the day it's in: "5 pm", "5 in the evening", "5 o'clock in the evening", "शाम 5 बजे". */
function halfAt(words: readonly string[], index: number): Clock["half"] {
  const [next, third, fifth, before, before2] = [1, 3, 5, -1, -2].map((step) => words[index + step] ?? "");
  // Right after a time, "mañana" is tomorrow and not the morning.
  const near = [next === "mañana" ? "" : next, third, fifth, before, before2];
  return near.map((word) => PART_OF_DAY.get(word ?? "")).find((half) => half !== undefined) ?? null;
}

/** Minutes to add for "half past five", "cinco y media" or "पौने पाँच". */
function extraMinutes(words: readonly string[], index: number): number {
  const said = pair(words, index - 2);
  const next = pair(words, index + 1);
  const before = words[index - 1] ?? "";
  if (said === "half past" || next === "y media" || words[index + 1] === "thirty" || before === HINDI_HALF_PAST) return 30;
  if (said === "quarter past" || next === "y cuarto" || before === "सवा") return 15;
  return said === "quarter to" || next === "menos cuarto" || before === "पौने" ? -15 : 0;
}

/** Every time of day in the words. */
export function clocksIn(words: readonly string[]): Clock[] {
  return words.flatMap((word, index) => {
    const named = NAMED.get(word);
    if (named) return [named];
    const number = numberIn(word);
    if (!number || !isTimeAt(words, index)) return [];
    const minutes = (number.hour * 60 + number.minute + extraMinutes(words, index) + 24 * 60) % (24 * 60);
    const half = number.hour > 12 ? "pm" : halfAt(words, index);
    return [{ hour: ((Math.floor(minutes / 60) + 11) % 12) + 1, minute: minutes % 60, half }];
  });
}

/** True unless the two differ in something both of them say. */
export const sameClock = (a: Clock, b: Clock): boolean =>
  a.hour === b.hour && a.minute === b.minute && (a.half === null || b.half === null || a.half === b.half);

const DAYS = [
  "monday tuesday wednesday thursday friday saturday sunday today tonight tomorrow",
  "lunes martes miércoles jueves viernes sábado domingo hoy",
  "सोमवार मंगलवार बुधवार गुरुवार शुक्रवार शनिवार रविवार आज परसों",
].join(" ");
const DAY_NAMES = list(DAYS.normalize("NFC"));
const MONTHS = [
  "january february march april may june july august september october november december",
  "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre",
  "जनवरी फ़रवरी फरवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर सितम्बर अक्टूबर अक्तूबर नवंबर नवम्बर दिसंबर दिसम्बर",
].join(" ");
const MONTH_NAMES = list(MONTHS.normalize("NFC"));
const ORDINALS = list("st nd rd th तारीख");

/** Day names, and numbers used as dates: "Friday", "January 2", "2 de enero", "the 5th". */
export function daysIn(words: readonly string[]): string[] {
  return words.filter((word, index) => {
    if (DAY_NAMES.has(word)) return true;
    if (!/^\d{1,2}$/.test(word)) return false;
    const [before = "", after = "", after2 = ""] = [words[index - 1], words[index + 1], words[index + 2]];
    return MONTH_NAMES.has(before) || MONTH_NAMES.has(after) || (after === "de" && MONTH_NAMES.has(after2)) || ORDINALS.has(after) || before === "el";
  });
}
