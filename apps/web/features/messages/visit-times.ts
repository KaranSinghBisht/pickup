import { wallClock } from "../../lib/zoned-time";

/** Working hours offered as one-tap choices. Any other time goes in the exact picker. */
const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
const DAY_MS = 24 * 60 * 60 * 1000;

export interface Choice {
  value: string;
  label: string;
}

export interface DayChoice extends Choice {
  /** Day of the month. */
  number: string;
}

const inUtc = (options: Intl.DateTimeFormatOptions, date: Date) =>
  new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(date);

/** The hours still to come on a day, as "09:00". None if it isn't a day, such as an emptied date box. */
export function openTimes(day: string, timezone: string, now: Date): Choice[] {
  if (Number.isNaN(Date.parse(`${day}T00:00Z`))) return [];
  const current = wallClock(now, timezone);
  return HOURS.map((hour) => `${String(hour).padStart(2, "0")}:00`)
    .filter((time) => `${day}T${time}` > current)
    .map((time) => ({ value: time, label: inUtc({ hour: "numeric" }, new Date(`${day}T${time}Z`)) }));
}

/** The next few days that still have an hour to offer, as "2026-12-26". */
export function openDays(timezone: string, now: Date, count = 6): DayChoice[] {
  const [today = ""] = wallClock(now, timezone).split("T");
  const start = Date.parse(`${today}T00:00Z`);
  const days = Array.from({ length: count + 1 }, (_, index) => {
    const date = new Date(start + index * DAY_MS);
    const label = index === 0 ? "Today" : index === 1 ? "Tomorrow" : inUtc({ weekday: "short" }, date);
    return { value: date.toISOString().slice(0, 10), label, number: inUtc({ day: "numeric" }, date) };
  });
  return days.filter(({ value }) => openTimes(value, timezone, now).length > 0).slice(0, count);
}

/** Moves the choice to another day, keeping the time unless it has already passed there. */
export function moveToDay(value: string, day: string, timezone: string, now: Date): string {
  const [, time = ""] = value.split("T");
  const moved = `${day}T${time}`;
  if (time && moved > wallClock(now, timezone)) return moved;
  return `${day}T${openTimes(day, timezone, now)[0]?.value ?? time}`;
}
