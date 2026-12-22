"use client";

import type { LanguageCode } from "@pickup/core";
import { Phone, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, buttonClass } from "@/features/shell/button";
import { Problem } from "@/features/shell/notice";
import { clock } from "@/lib/format";
import { AfterCall } from "./after-call";
import { TalkBar } from "./talk-bar";
import { Transcript } from "./transcript";
import { usePracticeCall } from "./use-practice-call";

interface PracticeCallProps {
  businessId: string;
  businessName: string;
  ownerName: string;
  languages: LanguageCode[];
  callbackFor: string | null;
  /** Whether the reader owns this business and can open its messages. */
  isOwner: boolean;
  /** Whether the server speaks and listens, rather than the browser. */
  hasSpeech: boolean;
}

const SPEECH_NOTE = "No phone needed. Your browser will ask to use the microphone. Just talk, or type instead. A speech service called Deepgram turns your voice into text, and we ask it not to keep either.";
const BROWSER_NOTE = "No phone needed. You'll hear your browser's voice here; real calls use a more natural one.";

function useSeconds(running: boolean): number {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) return;
    setSeconds(0);
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [running]);
  return seconds;
}

function Waveform({ active }: { active: boolean }) {
  return (
    <div aria-hidden className={`flex h-8 items-center gap-1 ${active ? "speaking" : ""}`}>
      {[0, 1, 2, 3, 4].map((bar) => (
        <span key={bar} className="h-full w-1.5 origin-center rounded-full bg-slip" style={{ "--bar": bar, transform: "scaleY(0.25)" } as React.CSSProperties} />
      ))}
    </div>
  );
}

export function PracticeCall(props: PracticeCallProps) {
  const { businessId, businessName, ownerName, languages, callbackFor, isOwner, hasSpeech } = props;
  const call = usePracticeCall({ businessId, callbackFor });
  const [voiceOn, setVoiceOn] = useState(true);
  const [partial, setPartial] = useState("");
  const seconds = useSeconds(call.phase === "live");
  const isCallback = callbackFor !== null;

  function toggleVoice() { call.setVoice(!voiceOn); setVoiceOn(!voiceOn); }

  return (
    <section aria-label="Practice call" className="flex h-[min(44rem,calc(100dvh-7rem))] flex-col overflow-hidden rounded-lg border border-rule bg-white">
      <header className="on-carbon flex items-center justify-between gap-4 bg-carbon px-5 py-4 text-white">
        <div>
          <p className="text-xl leading-tight font-semibold">{businessName}</p>
          <p className="text-white/80">
            {call.phase === "ready" && (isCallback ? "Pickup calls your customer back" : "Practice call")}
            {call.phase === "ringing" && "Ringing…"}
            {call.phase === "live" && clock(seconds)}
            {call.phase === "ended" && `Call ended, ${clock(seconds)}`}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <Waveform active={call.speaking} />
          <button type="button" onClick={toggleVoice} aria-pressed={voiceOn} aria-label="Read replies aloud" className="grid size-11 place-items-center rounded-md hover:bg-carbon-deep">
            {voiceOn ? <Volume2 aria-hidden className="size-5" /> : <VolumeX aria-hidden className="size-5" />}
          </button>
        </div>
      </header>

      {call.problem && <div className="p-4"><Problem>{call.problem}</Problem></div>}

      {call.phase === "ready" || call.phase === "ringing" ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center">
          <p className="max-w-sm text-lg">
            {isCallback
              ? "Play your customer. Pickup tells them what you decided and writes down their answer."
              : `Play a customer. Ask for a price, switch language, or talk over it, then see the message ${ownerName} gets.`}
          </p>
          <Button tone="answer" className="min-h-14 px-7 text-lg" disabled={call.phase === "ringing"} onClick={() => void call.answer(voiceOn)}>
            <Phone aria-hidden className={`size-5 ${call.phase === "ringing" ? "ringing" : ""}`} />
            {isCallback ? "Pick up" : "Call"}
          </Button>
          <p className="max-w-sm text-sm text-ink-soft">{hasSpeech ? SPEECH_NOTE : BROWSER_NOTE}{hasSpeech && languages.includes("hi") && " Hindi replies use your browser's voice."}</p>
        </div>
      ) : (
        <Transcript lines={call.lines} partial={partial} />
      )}

      {call.phase === "live" && (
        <TalkBar languages={languages} openLine={hasSpeech ? call.listen : null} onSay={call.say} onTalkOver={call.interrupt} onPartial={setPartial} onHangUp={call.hangUp} />
      )}
      {call.phase === "ended" && (
        <div className="max-h-[60%] overflow-y-auto border-t border-rule bg-desk p-5">
          {call.callId && !isCallback && <AfterCall callId={call.callId} ownerName={ownerName} />}
          <div className="mt-4 flex flex-wrap gap-3">
            {isOwner && (
              <Link className={buttonClass("carbon")} href={`/calls/${callbackFor ?? call.callId ?? ""}`}>
                {isCallback ? "See what they said" : "Open the message"}
              </Link>
            )}
            {!isOwner && <Link className={buttonClass("carbon")} href="/setup">Set up my own line</Link>}
            <Button tone="quiet" onClick={() => void call.answer(voiceOn)}>Call again</Button>
          </div>
        </div>
      )}
    </section>
  );
}
