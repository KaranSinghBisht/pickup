import type { Health } from "@pickup/core";
import type { ReactNode } from "react";
import { PhoneSlot } from "@/features/phone/phone-slot";
import type { PoseName } from "@/features/phone/pose";
import { ButtonLink } from "@/features/shell/button";
import { Answers } from "./answers";
import { CallMe } from "./call-me";
import { ExampleCall } from "./example-call";
import { RuleCheck } from "./rule-check";

const ROOM = "mx-auto max-w-[100rem] px-5 lg:px-10";

/** Words on the left, and the phone beside them on the right, or under them on a narrow page. */
function WithPhone({ pose, children }: { pose: PoseName; children: ReactNode }) {
  return (
    <div className={`${ROOM} grid items-center gap-x-16 gap-y-12 py-20 beside:min-h-[min(100svh,64rem)] beside:grid-cols-[minmax(0,1fr)_minmax(0,34vw)] beside:py-24`}>
      <div>{children}</div>
      <div data-phone-cue={pose} data-in={pose}>
        <PhoneSlot name={pose} still={pose} className="h-[34rem] beside:h-[min(80svh,46rem)]" />
      </div>
    </div>
  );
}

export function HearCall() {
  return (
    <section id="call" className="on-carbon scroll-mt-16 bg-carbon text-white">
      <WithPhone pose="listens">
        <h2 className="wide max-w-[14ch] text-display">Hear a call.</h2>
        <div className="mt-8"><ExampleCall /></div>
      </WithPhone>
    </section>
  );
}

export function Rules() {
  return (
    <section id="rules" className="scroll-mt-16 bg-slip">
      <WithPhone pose="stopped">
        <h2 className="wide max-w-[15ch] text-display text-carbon">Every sentence is checked before it’s said.</h2>
        <div className="mt-10"><RuleCheck /></div>
      </WithPhone>
    </section>
  );
}

export function CallBack() {
  return (
    <section id="answer" className="scroll-mt-16 bg-desk">
      <WithPhone pose="rosa"><Answers /></WithPhone>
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
      <WithPhone pose="rest">
        <h2 className="wide max-w-[16ch] text-display">Your line is ready in about a minute.</h2>
        <ol className="mt-10 grid gap-6">
          {STEPS.map(({ title, text }, index) => (
            <li key={title} className="grid grid-cols-[3rem_1fr]">
              <span aria-hidden className="wide text-4xl leading-none text-slip">{index + 1}</span>
              <div>
                <h3 className="text-xl leading-tight font-semibold">{title}</h3>
                <p className="mt-1 max-w-md text-white/85">{text}</p>
              </div>
            </li>
          ))}
        </ol>
        <ButtonLink href="/setup" tone="paper" className="mt-10 min-h-14 px-8 text-lg">Set up my line</ButtonLink>
        <p className="mt-6 max-w-2xl text-lg text-white/90">
          Free while it’s in early access.{" "}
          {health?.phone && health.demoNumber
            ? <>Call the demo line on <a className="font-semibold underline" href={`tel:${health.demoNumber}`}>{health.demoNumber}</a>, or try your own line in the browser. There’s a daily limit on call minutes.</>
            : "Today you can set up a line and call it from your browser. Phone numbers come next."}
        </p>
        {health?.callMe && <CallMe />}
        <p className="mt-10 max-w-3xl border-t border-white/25 pt-6 text-white/75">Calls are transcribed so you can read them, and callers are told so. Lines nobody uses for 30 days are deleted, messages included.</p>
      </WithPhone>
    </footer>
  );
}
