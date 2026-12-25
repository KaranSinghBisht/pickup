import type { Health } from "@pickup/core";
import { ButtonLink } from "@/features/shell/button";
import { Answers } from "./answers";
import { CallMe } from "./call-me";
import { ExampleCall } from "./example-call";
import { RuleCheck } from "./rule-check";

const ROOM = "mx-auto max-w-7xl px-5 py-20 lg:px-10 lg:py-28";

export function HearCall() {
  return (
    <section id="call" className="on-carbon scroll-mt-16 bg-carbon text-white">
      <div className={ROOM}>
        <h2 className="wide max-w-[16ch] text-display">She speaks Spanish. You read English.</h2>
        <div className="mt-6 lg:mt-10"><ExampleCall /></div>
      </div>
    </section>
  );
}

export function Rules() {
  return (
    <section id="rules" className="scroll-mt-16 bg-slip">
      <div className={ROOM}>
        <h2 className="wide max-w-[18ch] text-display text-carbon">Every sentence is checked before it’s said.</h2>
        <div className="mt-12"><RuleCheck /></div>
      </div>
    </section>
  );
}

export function CallBack() {
  return (
    <section id="answer" className="relative scroll-mt-16 overflow-hidden bg-worktop">
      <picture>
        <source media="(max-width: 63.99rem)" srcSet="/landing/rosa-phone-tall.webp" />
        <img
          src="/landing/rosa-phone-wide.webp" loading="lazy" alt="Rosa’s phone rings on a sunny worktop. The screen says Austin Plumbing is calling."
          className="w-full object-cover max-lg:aspect-square max-lg:max-h-[70svh] lg:absolute lg:inset-0 lg:h-full lg:object-left"
        />
      </picture>
      <div className="relative mx-auto flex max-w-7xl px-5 pb-16 max-lg:-mt-10 lg:min-h-[52rem] lg:items-center lg:justify-end lg:px-10 lg:py-20"><Answers /></div>
    </section>
  );
}

const STEPS = [
  { title: "Describe your business", text: "One or two sentences, in any of its languages. Include prices if you want callers to hear them." },
  { title: "Check what it wrote", text: "Your services, hours and the questions it will ask. Change anything that’s off." },
  { title: "Call it", text: "Ring your own receptionist in the browser and hear how it handles you." },
];

export function Start({ health }: { health: Health | null }) {
  return (
    <footer className="on-carbon bg-carbon text-white">
      <div className={ROOM}>
        <h2 className="wide max-w-[16ch] text-display">Your line is ready in about a minute.</h2>
        <ol className="mt-12 grid gap-x-12 gap-y-8 md:grid-cols-3">
          {STEPS.map(({ title, text }, index) => (
            <li key={title}>
              <span aria-hidden className="wide text-5xl text-slip">{index + 1}</span>
              <h3 className="mt-2 text-xl font-semibold">{title}</h3>
              <p className="mt-1 max-w-sm text-white/85">{text}</p>
            </li>
          ))}
        </ol>
        <ButtonLink href="/setup" tone="paper" className="mt-12 min-h-14 px-8 text-lg">Set up my line</ButtonLink>
        <p className="mt-6 max-w-2xl text-lg text-white/90">
          Free while it’s in early access.{" "}
          {health?.phone && health.demoNumber
            ? <>Call the demo line on <a className="font-semibold underline" href={`tel:${health.demoNumber}`}>{health.demoNumber}</a>, or try your own line in the browser. There’s a daily limit on call minutes.</>
            : "Today you can set up a line and call it from your browser. Phone numbers come next."}
        </p>
        {health?.callMe && <CallMe />}
        <p className="mt-10 max-w-3xl border-t border-white/25 pt-6 text-white/75">Calls are transcribed so you can read them, and callers are told so. Lines nobody uses for 30 days are deleted, messages included.</p>
      </div>
    </footer>
  );
}
