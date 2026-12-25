import Link from "next/link";
import type { ComponentProps } from "react";

type Tone = "carbon" | "answer" | "quiet" | "paper" | "outline";

const BASE =
  "inline-flex min-h-11 items-center justify-center gap-2 level rounded-md px-5 text-base font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55";
const TONES: Record<Tone, string> = {
  carbon: "bg-carbon text-white hover:bg-carbon-deep",
  answer: "bg-answer text-white hover:bg-answer-deep",
  quiet: "border-[1.5px] border-rule bg-white text-ink hover:border-ink-soft",
  paper: "bg-white text-carbon hover:bg-slip-pale",
  /** Quiet, on carbon blue. */
  outline: "border-[1.5px] border-white/50 text-white hover:border-white",
};

export function buttonClass(tone: Tone = "carbon", extra = ""): string {
  return `${BASE} ${TONES[tone]} ${extra}`;
}

export function Button({ tone, className, type = "button", ...props }: ComponentProps<"button"> & { tone?: Tone }) {
  return <button type={type} className={buttonClass(tone, className)} {...props} />;
}

export function ButtonLink({ tone, className, ...props }: ComponentProps<typeof Link> & { tone?: Tone; className?: string }) {
  return <Link className={buttonClass(tone, className)} {...props} />;
}
