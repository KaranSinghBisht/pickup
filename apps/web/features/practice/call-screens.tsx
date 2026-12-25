import type { LanguageCode } from "@pickup/core";
import { Phone, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { Button, buttonClass } from "@/features/shell/button";
import { clock } from "@/lib/format";
import { AfterCall } from "./after-call";
import type { Phase } from "./use-call-line";

const SPEECH_NOTE = "No phone needed. Your browser will ask to use the microphone. Just talk, or type instead. A speech service called Deepgram turns your voice into text, and we ask it not to keep either.";
const BROWSER_NOTE = "No phone needed. You'll hear your browser's voice here; real calls use a more natural one.";

interface CallTopProps {
  name: string;
  phase: Phase;
  seconds: number;
  isCallback: boolean;
  voiceOn: boolean;
  onToggleVoice(): void;
}

export function CallTop({ name, phase, seconds, isCallback, voiceOn, onToggleVoice }: CallTopProps) {
  const isTimed = phase === "live" || phase === "ended";
  return (
    <header className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-7">
      <div className="min-w-0">
        <p className="text-white/85">{phase === "ended" ? "Call ended" : isCallback ? "Practice callback" : "Practice call"}</p>
        <p className="wide text-2xl leading-tight break-words">{name}</p>
      </div>
      <div className="flex items-center gap-2">
        {isTimed && <p className="wide pt-1 text-2xl leading-none tabular-nums">{clock(seconds)}</p>}
        <button type="button" onClick={onToggleVoice} aria-pressed={voiceOn} aria-label="Read replies aloud" className="grid size-11 place-items-center rounded-full hover:bg-carbon-deep">
          {voiceOn ? <Volume2 aria-hidden className="size-5" /> : <VolumeX aria-hidden className="size-5" />}
        </button>
      </div>
    </header>
  );
}

interface BeforeCallProps {
  isCallback: boolean;
  isRinging: boolean;
  ownerName: string;
  hasSpeech: boolean;
  languages: LanguageCode[];
  onAnswer(): void;
}

export function BeforeCall({ isCallback, isRinging, ownerName, hasSpeech, languages, onAnswer }: BeforeCallProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center-safe gap-7 overflow-y-auto px-6 py-6 text-center">
      <p className="wide max-w-md text-[1.625rem] leading-tight text-balance">
        {isCallback ? "Pickup is calling your customer back. Play the customer." : `Play a customer, then see the message ${ownerName} gets.`}
      </p>
      <button type="button" onClick={onAnswer} disabled={isRinging} className="group flex flex-col items-center gap-3 rounded-lg px-4 pt-2 text-xl font-semibold">
        <span className="grid size-24 place-items-center rounded-full bg-answer transition-colors group-hover:bg-answer-deep">
          <Phone aria-hidden className={`size-10 ${isRinging || isCallback ? "ringing" : ""}`} />
        </span>
        {isRinging ? "Ringing…" : isCallback ? "Pick up" : "Call"}
      </button>
      <p className="max-w-sm text-white/85">
        {isCallback ? "You'll hear what was decided, and your answer gets written down." : "Ask for a price, switch language, or talk over it."}
      </p>
      <p className="max-w-md text-sm text-white/75">{hasSpeech ? SPEECH_NOTE : BROWSER_NOTE}{hasSpeech && languages.includes("hi") && " Hindi replies use your browser's voice."}</p>
    </div>
  );
}

interface EndedCallProps {
  callId: string | null;
  callbackFor: string | null;
  ownerName: string;
  isOwner: boolean;
  onCallAgain(): void;
}

/** The slip arrives where the call was. */
export function EndedCall({ callId, callbackFor, ownerName, isOwner, onCallAgain }: EndedCallProps) {
  const isCallback = callbackFor !== null;
  return (
    <div className="max-h-[80%] shrink-0 overflow-y-auto bg-carbon-deep px-5 pt-5 pb-6 sm:px-7">
      {callId && !isCallback && <div className="mb-5"><AfterCall callId={callId} ownerName={ownerName} /></div>}
      <div className="flex flex-wrap gap-3">
        {isOwner && (
          <Link className={buttonClass("paper")} href={`/calls/${callbackFor ?? callId ?? ""}`}>
            {isCallback ? "See what they said" : "Open the message"}
          </Link>
        )}
        {!isOwner && <Link className={buttonClass("paper")} href="/setup">Set up my own line</Link>}
        {/* A callback happens once. Trying again is offered on the message, where the answer can change too. */}
        {!isCallback && <Button tone="outline" onClick={onCallAgain}>Call again</Button>}
      </div>
    </div>
  );
}
