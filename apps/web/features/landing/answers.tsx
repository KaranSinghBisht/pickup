"use client";

import { Check, PhoneCall, X } from "lucide-react";
import { useState } from "react";

const ANSWERS = [
  { button: "Take the job", Icon: Check, spanish: "Dana puede hacer el trabajo y piensa ir el sábado a las 9:00 a.m. ¿Le parece bien?", english: "Dana can take the job and plans to come on Saturday at 9:00 AM. Does that work for you?" },
  { button: "I’ll call them back", Icon: PhoneCall, spanish: "Dana le llamará el sábado a las 9:00 a.m. ¿Le parece bien?", english: "Dana will phone you on Saturday at 9:00 AM. Does that work for you?" },
  { button: "Turn it down", Icon: X, spanish: "Lo siento, Dana no puede hacer este trabajo. Gracias por llamar. ¿Quiere dejar algún mensaje?", english: "I’m sorry, Dana can’t take this one on. Thank you for calling. Is there anything you’d like me to pass on?" },
];

/** Dana presses one of three buttons; this is what Rosa hears when her phone rings. */
export function Answers() {
  const [picked, setPicked] = useState(0);
  const { spanish, english } = ANSWERS[picked]!;
  return (
    <div className="max-w-xl rounded-lg lg:max-xl:max-w-md bg-white p-5 shadow-[0_24px_48px_-20px_rgb(27_26_74/0.5)] sm:p-7">
      <h2 className="wide text-title text-carbon">You press one button. Pickup makes the call.</h2>
      <ul className="mt-6 grid gap-2">
        {ANSWERS.map(({ button, Icon }, index) => (
          <li key={button}>
            <button
              type="button" aria-pressed={index === picked} onClick={() => setPicked(index)}
              className="level flex min-h-12 w-full items-center gap-3 rounded-md border-[1.5px] border-rule px-4 text-left text-lg font-semibold hover:border-ink-soft aria-pressed:border-carbon aria-pressed:bg-carbon aria-pressed:text-white"
            >
              <Icon aria-hidden className="size-5" />{button}
            </button>
          </li>
        ))}
      </ul>
      <div aria-live="polite" className="mt-6 min-h-[11.5rem] sm:min-h-[9.5rem]"><div key={picked}>
        <p className="text-ink-soft">Rosa picks up and hears</p>
        <p lang="es" className="write-in mt-1 text-xl leading-snug font-semibold text-carbon">{spanish}</p>
        <p className="mt-2 leading-snug">{english}</p>
      </div></div>
      <p className="mt-4 border-t border-rule pt-4 text-ink-soft">In early access you play the customer, and hear the callback in your browser.</p>
    </div>
  );
}
