import { DEMO_BUSINESS_ID } from "@pickup/core";
import { Phone } from "lucide-react";
import Link from "next/link";
import { PhoneSlot } from "@/features/phone/phone-slot";
import type { PoseName } from "@/features/phone/pose";
import { DescribeForm } from "@/features/setup/describe-form";
import { Kitchen } from "./kitchen";

/** The promise, the one box to fill in, and Dana's phone ringing on the floor. */
export function Opening() {
  return (
    <section aria-label="Start" className="relative flex flex-col bg-desk [--kitchen:min(150vw,46rem)] min-[34rem]:[--kitchen:max(62vw,31rem)] lg:min-h-svh">
      <Kitchen />
      <span data-phone-cue="floor" data-in="floor" className="lg:hidden" />
      <div className="relative grid flex-1 px-5 pt-20 pb-6 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,21vw)] lg:gap-10 lg:pr-6 lg:pl-10 lg:pt-22 lg:pb-10">
        <div className="flex flex-col justify-between gap-6">
          <h1 className="wide text-hero text-carbon max-lg:h-[calc(var(--kitchen)-6.5rem)]">You’re under a sink. <br />Your phone still <br className="max-sm:hidden" />gets answered.</h1>
          <div className="w-full max-w-lg rounded-lg bg-white p-5 shadow-[0_24px_48px_-20px_rgb(27_26_74/0.5)] sm:p-6">
            <p className="mb-4 text-lg leading-snug">
              Pickup is an AI receptionist. It talks to callers in English, Hindi or Spanish, and leaves you a message in your language.
            </p>
            <DescribeForm />
            <Link href={`/practice/${DEMO_BUSINESS_ID}`} className="mt-2 -mb-2 inline-flex min-h-11 items-center gap-2 rounded-md font-semibold text-carbon underline decoration-rule underline-offset-4 hover:decoration-carbon">
              <Phone aria-hidden className="size-5" /><span>Or call our demo plumber<span className="max-sm:hidden"> in your browser</span></span>
            </Link>
          </div>
        </div>
        <div data-phone-cue="hero" data-in="hero" className="max-lg:hidden">
          <PhoneSlot name="hero" still="hero" className="h-full max-h-[52rem]" />
        </div>
      </div>
    </section>
  );
}

const STEPS: { pose: PoseName; title: string; text: string }[] = [
  { pose: "rings", title: "It rings. Your hands are full.", text: "Rosa has a leak across town, and she’d like someone today." },
  { pose: "answers", title: "Pickup answers in her language.", text: "It says it’s an AI, asks what’s wrong, and gives only the prices you set." },
  { pose: "reads", title: "You read it in yours.", text: "Who called, what’s wrong, where it is, and when to come." },
  { pose: "agrees", title: "You take the job. Pickup calls her back.", text: "She says yes to the time, and you see her answer on the message." },
];

/** One call, start to end. The phone stays beside the words and shows each part. */
export function Story() {
  return (
    <section id="how" aria-label="How a call goes" className="scroll-mt-16 overflow-clip bg-desk">
      <div className="mx-auto max-w-[100rem] px-5 beside:grid beside:grid-cols-[minmax(0,1fr)_minmax(0,34vw)] beside:gap-12 beside:px-10">
        <div data-phone-pinned className="sticky top-16 z-10 h-[50svh] bg-desk pt-5 after:absolute after:inset-x-0 after:top-full after:h-10 after:bg-linear-to-b after:from-desk after:to-desk/0 beside:order-2 beside:h-[calc(100svh-4rem)] beside:py-10 beside:after:hidden">
          <PhoneSlot name="story" still="reads" className="h-full" />
        </div>
        <ol className="pb-[12svh] beside:pb-0">
          {STEPS.map(({ pose, title, text }) => (
            <li key={pose} className="flex min-h-[62svh] items-center beside:min-h-[92svh]">
              <div data-phone-cue={pose} data-in="story">
                <h2 className="wide max-w-[12ch] text-story text-carbon">{title}</h2>
                <p className="mt-4 max-w-lg text-xl leading-snug beside:mt-6 beside:text-2xl beside:leading-snug">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
