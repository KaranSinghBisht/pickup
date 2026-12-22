"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/features/shell/button";

const EXAMPLES = [
  "I'm Dana, a plumber in Austin. $95 a visit, closed Sundays.",
  "मैं रमेश हूँ, पुणे में बढ़ई। विज़िट के ₹300, रविवार बंद।",
  "Soy Lucía, tengo una peluquería en San Antonio. Corte $25.",
];

interface DescribeFormProps {
  initial?: string;
  busy?: boolean;
  /** Without this the form opens the setup page, so it works before scripts load. */
  onSubmit?(description: string): void;
}

export function DescribeForm({ initial = "", busy = false, onSubmit }: DescribeFormProps) {
  const [text, setText] = useState(initial);

  function submit(event: FormEvent) {
    if (!onSubmit) return;
    event.preventDefault();
    onSubmit(text.trim());
  }

  return (
    <form action="/setup" method="get" onSubmit={submit} className="text-ink">
      <label htmlFor="describe" className="sr-only">Describe your business</label>
      <div className="rounded-lg bg-white p-2 ring-[1.5px] ring-rule focus-within:ring-[3px] focus-within:ring-carbon">
        <textarea
          id="describe" name="d" required minLength={8} maxLength={1200} rows={3} value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="I'm Dana, a plumber in Austin. $95 a visit, closed Sundays."
          className="block w-full resize-none bg-transparent px-3 py-2 text-lg leading-snug outline-none placeholder:text-ink-soft"
        />
        <div className="flex justify-end">
          <Button type="submit" disabled={busy}>{busy ? "Writing it up…" : "Set up my line"}</Button>
        </div>
      </div>
      {onSubmit && (
        <div className="mt-4">
          <p className="text-ink-soft">Or start from one of these:</p>
          <ul className="mt-1">
            {EXAMPLES.map((example) => (
              <li key={example}>
                <button type="button" onClick={() => setText(example)} className="min-h-10 py-1 text-left font-medium text-carbon underline decoration-rule underline-offset-4 hover:decoration-carbon">
                  {example}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}
