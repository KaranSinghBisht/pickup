import type { Health } from "@pickup/core";
import type { ReactNode } from "react";
import { CallMe } from "./call-me";

function Band({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="wide max-w-2xl text-title">{title}</h2>
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

const STEPS = [
  { title: "Describe your business", text: "One or two sentences, in any of its languages. Include prices if you want callers to hear them." },
  { title: "Check what it wrote", text: "Your services, hours and the questions it will ask. Change anything that's off." },
  { title: "Call it", text: "Ring your own receptionist in the browser and hear how it handles you." },
];

export function Steps() {
  return (
    <Band title="Ready in about a minute">
      <ol className="grid gap-10 md:grid-cols-3">
        {STEPS.map(({ title, text }, index) => (
          <li key={title}>
            <span aria-hidden className="wide text-5xl text-slip-line">{index + 1}</span>
            <h3 className="mt-2 text-xl font-semibold">{title}</h3>
            <p className="mt-1 max-w-sm">{text}</p>
          </li>
        ))}
      </ol>
    </Band>
  );
}

const STOPPED = [
  { wrote: "That'll be around $400.", heard: "Dana will confirm the price with you directly." },
  { wrote: "You're booked for Tuesday at 10.", heard: "I'll pass that on as a request, and Dana will confirm it with you." },
];

export function Rules() {
  return (
    <Band title="It can't quote a price you didn't give it" className="bg-desk">
      <p className="-mt-5 mb-8 max-w-2xl text-lg">
        AI writes the replies. Ordinary code reads each sentence before it's spoken, and swaps out anything only you can
        say. If a caller smells gas or sees fire, they get a fixed safety message and you get an urgent one.
      </p>
      <ul className="max-w-4xl divide-y divide-rule border-y border-rule">
        {STOPPED.map(({ wrote, heard }) => (
          <li key={wrote} className="grid gap-x-10 gap-y-3 py-5 text-lg md:grid-cols-2">
            <p><span className="block text-sm text-ink-soft">If the AI writes</span><q className="line-through decoration-urgent decoration-2">{wrote}</q></p>
            <p><span className="block text-sm text-ink-soft">The caller hears</span><q className="font-semibold">{heard}</q></p>
          </li>
        ))}
      </ul>
    </Band>
  );
}

const ANSWERS = [
  { button: "Take the job", result: "It calls the customer, tells them when you're coming, and asks if that works." },
  { button: "I'll call them back", result: "It tells the customer when to expect you, so they don't ring the next name on the list." },
  { button: "Turn it down", result: "It lets them know politely, so you don't have to." },
];

export function Finish() {
  return (
    <Band title="Then it tells the customer what you decided">
      <dl className="max-w-4xl">
        {ANSWERS.map(({ button, result }) => (
          <div key={button} className="grid gap-x-10 border-b border-rule py-5 last:border-0 md:grid-cols-[15rem_1fr]">
            <dt className="text-xl font-semibold text-carbon">{button}</dt>
            <dd className="text-lg">{result}</dd>
          </div>
        ))}
      </dl>
    </Band>
  );
}

export function Availability({ health }: { health: Health | null }) {
  return (
    <footer className="on-carbon bg-carbon text-white">
      <div className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="wide max-w-2xl text-title">Free while it's in early access</h2>
        <p className="mt-4 max-w-2xl text-lg text-white/90">
          {health?.phone && health.demoNumber
            ? <>Call the demo line on <a className="font-semibold underline" href={`tel:${health.demoNumber}`}>{health.demoNumber}</a>, or try your own line in the browser. There's a daily limit on call minutes.</>
            : "Today you can set up a line and call it from your browser. Phone numbers come next."}
        </p>
        {health?.callMe && <CallMe />}
        <p className="mt-10 text-white/75">Calls are transcribed so you can read them, and callers are told so. Lines nobody uses for 30 days are deleted, messages included.</p>
      </div>
    </footer>
  );
}
