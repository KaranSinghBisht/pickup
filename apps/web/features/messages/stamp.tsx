import type { LanguageCode } from "@pickup/core";
import { dateTime } from "@/lib/format";
import { AGREED_STAMP } from "./labels";

/** Pressed onto the slip once the customer has said yes. */
export function AgreedStamp({ lang, when, timezone }: { lang: LanguageCode; when: string | null; timezone: string }) {
  return (
    <div className="stamp absolute right-3 -bottom-7 rounded-md border-[3px] border-answer bg-white/85 px-3.5 pt-1.5 pb-1 text-center text-answer">
      <span className="wide block text-2xl leading-none">{AGREED_STAMP[lang]}</span>
      {when && <span className="text-sm font-semibold">{dateTime(when, timezone, lang)}</span>}
    </div>
  );
}
