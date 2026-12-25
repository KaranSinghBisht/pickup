/** Clock times in the business's own time zone, in the "2026-12-23T09:00" form that date inputs use. */

const pad = (value: number) => String(value).padStart(2, "0");

/** What a clock on the wall in this time zone reads at a given moment. */
export function wallClock(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

/** The moment a wall clock in this time zone reads `value`. Null if it isn't a time, or if the clocks skip it when they go forward. */
export function fromWallClock(value: string, timezone: string): Date | null {
  const asUtc = Date.parse(`${value}Z`);
  if (Number.isNaN(asUtc)) return null;
  const offsetAt = (moment: number) => Date.parse(`${wallClock(new Date(moment), timezone)}Z`) - moment;
  // The offset is first read near the target, then again at the target, in case the clocks change between the two.
  const nearby = asUtc - offsetAt(asUtc);
  const moment = new Date(asUtc - offsetAt(nearby));
  return wallClock(moment, timezone) === value.slice(0, 16) ? moment : null;
}

/** The next time the clock there reads this hour. */
export function nextAt(hour: number, timezone: string, now: Date): string {
  const [today = ""] = wallClock(now, timezone).split("T");
  const candidate = `${today}T${pad(hour)}:00`;
  if (candidate > wallClock(now, timezone)) return candidate;
  const tomorrow = new Date(Date.parse(`${today}T00:00Z`) + 24 * 60 * 60 * 1000);
  return `${tomorrow.toISOString().slice(0, 10)}T${pad(hour)}:00`;
}
