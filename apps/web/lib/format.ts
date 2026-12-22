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
