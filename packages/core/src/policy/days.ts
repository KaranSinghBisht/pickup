/** Days, dates and parts of the day in spoken sentences, read from the same lists of words as `clock.ts`. */

const list = (...words: string[]) => new Set(words.join(" ").normalize("NFC").split(" "));

const DAY_NAMES = list(
  "monday tuesday wednesday thursday friday saturday sunday today tonight tomorrow",
  "lunes martes miércoles jueves viernes sábado domingo hoy",
  "सोमवार मंगलवार बुधवार गुरुवार शुक्रवार शनिवार रविवार आज कल परसों",
);
const MONTH_NAMES = list(
  "january february march april may june july august september october november december",
  "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre",
  "जनवरी फ़रवरी फरवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर सितम्बर अक्टूबर अक्तूबर नवंबर नवम्बर दिसंबर दिसम्बर",
);
const AFTER_DATE = list("st nd rd th तारीख");
const ORDINALS = (
  "first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth " +
  "sixteenth seventeenth eighteenth nineteenth twentieth"
).split(" ");

const isNumber = (word = "") => /^\d{1,2}$/.test(word);
/** "Mañana" is tomorrow, unless it's "de la mañana" or "esta mañana". */
const isMorning = (words: readonly string[], index: number) => ["la", "de", "esta"].includes(words[index - 1] ?? "");

/** "Next Friday" and "a week on Friday" aren't the Friday the owner means. */
function whichDay(words: readonly string[], index: number): string {
  const [day = "", before = "", before2 = ""] = [words[index], words[index - 1], words[index - 2]];
  if (before === "next" || before === "अगले") return `next ${day}`;
  if (before2 === "week" && ["on", "from"].includes(before)) return `week on ${day}`;
  return before === "this" ? `this ${day}` : day;
}

/** The number in "Friday the twelfth" or "on the twenty first", or null. "The first thing" isn't a date. */
function ordinalAt(words: readonly string[], index: number): string | null {
  const number = ORDINALS.indexOf(words[index] ?? "") + 1;
  if (number === 0) return null;
  const tens = { twenty: 20, thirty: 30 }[words[index - 1] ?? ""] ?? 0;
  const the = index - (tens > 0 ? 2 : 1);
  const isAfterDay = DAY_NAMES.has(words[the - 1] ?? "") || words[the - 1] === "on";
  return words[the] === "the" && isAfterDay ? String(tens + number) : null;
}

/** True for a number used as a date: "January 2", "2 de enero", "the 5th", "el 5". */
export function isDate(words: readonly string[], index: number): boolean {
  if (!isNumber(words[index])) return false;
  const [before = "", after = "", after2 = ""] = [words[index - 1], words[index + 1], words[index + 2]];
  return MONTH_NAMES.has(before) || MONTH_NAMES.has(after) || (after === "de" && MONTH_NAMES.has(after2)) || AFTER_DATE.has(after) || before === "el";
}

/** A month counts beside a number, so that "it may take a while" isn't one. */
const hasDateBeside = (words: readonly string[], index: number) =>
  isNumber(words[index + 1]) || isNumber(words[index - 1]) || (words[index - 1] === "de" && isNumber(words[index - 2]));

/** Every day, date and month in the words: "Friday, March 19" gives friday, march and 19. */
export function daysIn(words: readonly string[]): string[] {
  return words.flatMap((word, index) => {
    if (DAY_NAMES.has(word)) return [whichDay(words, index)];
    if (word === "mañana") return isMorning(words, index) ? [] : [word];
    if (MONTH_NAMES.has(word)) return hasDateBeside(words, index) ? [word] : [];
    return ordinalAt(words, index) ?? (isDate(words, index) ? [word] : []);
  });
}

/** When each part of the day starts and ends. They overlap, as people's do. */
const PARTS: [Set<string>, from: number, to: number][] = [
  [list("morning mañana madrugada सुबह"), 0, 12],
  [list("afternoon दोपहर"), 12, 18],
  [list("tarde"), 12, 21],
  [list("evening शाम"), 16, 23],
  [list("night tonight noche रात"), 18, 24],
];
const WISHES = list("good nice great lovely wonderful buena buenas buenos feliz शुभ");

/** A part of the day that the hour (0 to 23) isn't in, as in "Friday morning" for 3 PM. A "good morning" doesn't count. */
export function otherPartOfDay(words: readonly string[], hour: number): string | null {
  const isOther = (word: string, index: number) => {
    if (WISHES.has(words[index - 1] ?? "") || (word === "mañana" && !isMorning(words, index))) return false;
    return PARTS.some(([names, from, to]) => names.has(word) && (hour < from || hour >= to));
  };
  return words.find(isOther) ?? null;
}
