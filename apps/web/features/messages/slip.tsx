import type { LanguageCode } from "@pickup/core";
import type { ReactNode } from "react";

export interface SlipField {
  label: string;
  value: string | null;
}

interface SlipProps {
  /** Printed on the binding strip. */
  title: string;
  lang: LanguageCode;
  fields: SlipField[];
  message: string;
  urgent?: boolean;
  /** The white top sheet, or the pink copy underneath. */
  sheet?: "pink" | "white";
  /** Write the lines in one after another. */
  animate?: boolean;
  /** Bigger writing, for when the slip is the page. */
  isLarge?: boolean;
  className?: string;
  children?: ReactNode;
}

const WORDS: Record<LanguageCode, { urgent: string; notSaid: string }> = {
  en: { urgent: "Urgent", notSaid: "Not said" },
  hi: { urgent: "तुरंत", notSaid: "नहीं बताया" },
  es: { urgent: "Urgente", notSaid: "No lo dijo" },
};

const SHEETS = {
  pink: { paper: "bg-slip", strip: "bg-slip-line", rule: "border-slip-line" },
  white: { paper: "bg-white", strip: "bg-desk", rule: "border-rule" },
};

function FieldRow({ field, notSaid, line, rule, animate }: { field: SlipField; notSaid: string; line: number; rule: string; animate: boolean }) {
  return (
    <div className={`flex items-baseline gap-3 border-b ${rule} py-1.5`}>
      <dt className="w-20 shrink-0 text-sm text-ink/75">{field.label}</dt>
      <dd
        key={field.value}
        className={`min-h-6 min-w-0 flex-1 break-words font-semibold text-carbon ${animate ? "write-in" : ""}`}
        style={{ "--line": line } as React.CSSProperties}
      >
        {field.value ?? <span className="font-normal text-ink/60">{notSaid}</span>}
      </dd>
    </div>
  );
}

/** A receptionist's message slip: printed labels, with carbon-blue writing. */
export function Slip({
  title, lang, fields, message, urgent = false, sheet = "pink", animate = false, isLarge = false, className = "", children,
}: SlipProps) {
  const { paper, strip, rule } = SHEETS[sheet];
  return (
    <article lang={lang} className={`rounded-[3px] ${paper} text-ink shadow-[0_1px_0_rgb(27_26_74/0.25),0_14px_28px_-14px_rgb(27_26_74/0.45)] ${className}`}>
      <div className={`flex items-center justify-between gap-3 rounded-t-[3px] ${strip} px-5 py-2`}>
        <h3 className="font-semibold">{title}</h3>
        {urgent && (
          <span className="-rotate-3 rounded-sm border-2 border-urgent bg-white px-2 text-sm font-bold text-urgent">
            {WORDS[lang].urgent}
          </span>
        )}
      </div>
      <div className="px-5 pb-5 pt-2">
        <dl>
          {fields.map((field, index) => (
            <FieldRow key={field.label} field={field} notSaid={WORDS[lang].notSaid} line={index} rule={rule} animate={animate} />
          ))}
        </dl>
        <p
          key={message}
          className={`mt-3 leading-snug font-medium text-carbon ${isLarge ? "text-lg" : "text-[1.0625rem]"} ${animate ? "write-in" : ""}`}
          style={{ "--line": fields.length } as React.CSSProperties}
        >
          {message}
        </p>
        {children}
      </div>
    </article>
  );
}
