"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { buttonClass } from "@/features/shell/button";
import { Wordmark } from "@/features/shell/header";

const PARTS = [
  { href: "#how", label: "How it works" },
  { href: "#call", label: "Hear a call" },
  { href: "#rules", label: "What it won't say" },
  { href: "#answer", label: "Your answer" },
];

/** A mark on the page, and whether it has been scrolled past. */
function useMark() {
  const mark = useRef<HTMLDivElement>(null);
  const [isPast, setIsPast] = useState(false);
  useEffect(() => {
    if (!mark.current) return;
    const observer = new IntersectionObserver((entries) => setIsPast(entries.at(-1)?.isIntersecting === false));
    observer.observe(mark.current);
    return () => observer.disconnect();
  }, []);
  return { mark, isPast };
}

/** Clear over the kitchen at first; white once anything slides under it, with a way back to setup once the box has gone. */
export function TopBar() {
  const top = useMark();
  const box = useMark();
  return (
    <>
      <div ref={top.mark} aria-hidden className="absolute top-0 size-px" />
      <div ref={box.mark} aria-hidden className="absolute top-0 h-[80svh] w-px" />
      <header className={`inset-x-0 top-0 z-30 text-carbon transition-colors duration-200 ${top.isPast ? "fixed bg-white shadow-[0_1px_0_var(--color-rule)]" : "absolute"}`}>
        <nav aria-label="Main" className="flex h-16 items-center gap-6 px-5 lg:px-10">
          <Wordmark className="pt-1" />
          <ul className="flex gap-1 max-lg:hidden">
            {PARTS.map(({ href, label }) => (
              <li key={href}><a href={href} className="level inline-flex min-h-11 items-center rounded-md px-3 font-medium text-ink hover:text-carbon">{label}</a></li>
            ))}
          </ul>
          <Link href="/calls" className={`level ml-auto inline-flex min-h-11 items-center rounded-md px-3 font-medium text-ink hover:text-carbon ${top.isPast ? "" : "bg-white/85"}`}>My messages</Link>
          {box.isPast && <Link href="/setup" className={buttonClass("carbon", "-ml-3 max-sm:hidden")}>Set up my line</Link>}
        </nav>
      </header>
    </>
  );
}
