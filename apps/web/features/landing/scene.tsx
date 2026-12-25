import { DEMO_BUSINESS_ID } from "@pickup/core";
import { Phone } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { DescribeForm } from "@/features/setup/describe-form";
import { Kitchen } from "./kitchen";

function Opening() {
  return (
    <div className="mb-[50svh] flex min-h-svh flex-col justify-between gap-6 px-5 pt-20 pb-6 lg:px-10 lg:pt-22 lg:pb-10">
      <h1 className="wide text-hero text-carbon">You’re under a sink. <br />Your phone still <br className="tall:hidden" />gets answered.</h1>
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
  );
}

function Moment({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-svh items-center justify-end px-5 lg:px-10 tall:items-end tall:justify-start tall:pb-10">
      <div className="w-full max-w-md rounded-lg bg-white px-6 py-6 shadow-[0_24px_48px_-20px_rgb(27_26_74/0.5)] sm:px-8 sm:py-7">
        <h2 className="wide text-title text-carbon">{title}</h2>
        <p className="mt-3 text-lg leading-snug">{children}</p>
      </div>
    </div>
  );
}

/** The whole story in one shot: the phone rings, Pickup answers, Dana reads the message, the customer says yes. */
export function Scene() {
  return (
    <Kitchen>
      <Opening />
      <Moment title="It rings. Dana’s hands are full.">Rosa has a leak across town, and she’d like someone today.</Moment>
      <Moment title="Pickup answers in Rosa’s language.">It says it’s an AI, asks what’s wrong, and gives only the prices Dana set.</Moment>
      <Moment title="Dana reads it in English.">Who called, what’s wrong, where it is, and when to come.</Moment>
      <Moment title="Dana takes the job. Pickup calls Rosa back.">She says yes to the time, and Dana sees her answer on the message.</Moment>
    </Kitchen>
  );
}
