import { DEMO_BUSINESS_ID } from "@pickup/core";
import { Phone } from "lucide-react";
import Link from "next/link";
import { Slip } from "@/features/messages/slip";
import { DescribeForm } from "@/features/setup/describe-form";
import { Wordmark } from "@/features/shell/header";

/** The same message twice: as the caller said it, and the copy the owner reads. */
function CarbonCopy() {
  return (
    <figure className="relative mx-auto w-full max-w-md pb-2 lg:mr-0">
      <Slip
        sheet="white" lang="es" title="Lo que dijo" className="w-[90%] -rotate-2 pb-5"
        fields={[{ label: "De", value: "Rosa Medina" }, { label: "Asunto", value: "Fuga bajo el fregadero" }]}
        message="“Hay agua goteando del tubo. ¿Cuánto cobra por venir?”"
      />
      <Slip
        animate lang="en" title="While you were out" className="relative -mt-4 ml-auto w-[92%] rotate-1"
        fields={[
          { label: "From", value: "Rosa Medina" },
          { label: "About", value: "Leak under the kitchen sink" },
          { label: "Where", value: "East 7th Street" },
          { label: "Best time", value: "After 4 PM today" },
        ]}
        message="The pipe is dripping into a bucket. She asked what a visit costs, and was told $95."
      />
      <figcaption className="mt-5 text-center text-white/80">Example message. She spoke Spanish, you read English.</figcaption>
    </figure>
  );
}

export function Hero() {
  return (
    <div className="on-carbon bg-carbon text-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Wordmark />
        <Link href="/calls" className="inline-flex min-h-11 items-center rounded-md px-3 font-medium hover:bg-carbon-deep">My messages</Link>
      </header>
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 pt-8 pb-20 lg:grid-cols-[1.35fr_1fr] lg:pt-14 lg:pb-28">
        <div>
          <h1 className="wide text-display">You’re under a sink. Your phone still gets answered.</h1>
          <p className="mt-6 max-w-xl text-xl leading-snug text-white/90">
            Pickup is an AI receptionist for people who work with their hands. It talks to your callers in their language
            and leaves you a message in yours.
          </p>
          <div className="mt-8 max-w-xl"><DescribeForm /></div>
          <Link href={`/practice/${DEMO_BUSINESS_ID}`} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-md font-semibold underline decoration-white/50 underline-offset-4 hover:decoration-white">
            <Phone aria-hidden className="size-5" />Or call our demo plumber in your browser
          </Link>
        </div>
        <CarbonCopy />
      </div>
    </div>
  );
}
