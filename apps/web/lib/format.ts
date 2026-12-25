import { LANGUAGES, type LanguageCode } from "@pickup/core";

export function dateTime(iso: string, timezone?: string, lang: LanguageCode = "en"): string {
  return new Intl.DateTimeFormat(LANGUAGES[lang].locale, {
    weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: timezone,
  }).format(new Date(iso));
}

export function duration(startedAt: string, endedAt: string | null): string | null {
  if (!endedAt) return null;
  const seconds = Math.max(0, Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 1000));
  return seconds < 60 ? `${seconds} sec` : `${Math.floor(seconds / 60)} min ${seconds % 60} sec`;
}

export function clock(totalSeconds: number): string {
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

export function clockTime(iso: string, timezone: string): string {
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: timezone }).format(new Date(iso));
}

/** "Saturday, December 26". */
export function longDay(iso: string, timezone: string): string {
  return new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: timezone }).format(new Date(iso));
}

/** The time if it was today there, otherwise the day. */
export function timeOrDay(iso: string, timezone: string, now = new Date()): string {
  const day = (date: Date) => new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short", timeZone: timezone }).format(date);
  return day(new Date(iso)) === day(now) ? clockTime(iso, timezone) : day(new Date(iso));
}
