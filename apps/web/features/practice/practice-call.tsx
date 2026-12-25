"use client";

import type { LanguageCode } from "@pickup/core";
import { useEffect, useState } from "react";
import { Problem } from "@/features/shell/notice";
import { BeforeCall, CallTop, EndedCall } from "./call-screens";
import { TalkBar } from "./talk-bar";
import { Transcript } from "./transcript";
import { usePracticeCall } from "./use-practice-call";
import { useTurn } from "./use-turn";
import { VoiceWave } from "./voice-wave";

interface PracticeCallProps {
  businessId: string;
  businessName: string;
  ownerName: string;
  languages: LanguageCode[];
  callbackFor: string | null;
  /** What the caller is most likely to speak: on a callback, what they spoke before. */
  firstLanguage: LanguageCode;
  /** Whether the reader owns this business and can open its messages. */
  isOwner: boolean;
  /** Whether the server speaks and listens, rather than the browser. */
  hasSpeech: boolean;
}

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

/** A whole phone call on one screen: before, during and after. */
export function PracticeCall({ businessId, businessName, ownerName, languages, callbackFor, firstLanguage, isOwner, hasSpeech }: PracticeCallProps) {
  const call = usePracticeCall({ businessId, callbackFor });
  const [voiceOn, setVoiceOn] = useState(true);
  const [partial, setPartial] = useState("");
  const seconds = useSeconds(call.phase === "live");
  const turn = useTurn(call.lines, call.speaking, voiceOn);
  const isCallback = callbackFor !== null;
  const isBefore = call.phase === "ready" || call.phase === "ringing";
  const answer = () => void call.answer(voiceOn);

  function toggleVoice() { call.setVoice(!voiceOn); setVoiceOn(!voiceOn); }

  return (
    <section aria-label="Practice call" className="on-carbon flex h-[min(47rem,calc(100dvh-7rem))] flex-col overflow-hidden bg-carbon text-white max-sm:h-auto max-sm:min-h-0 max-sm:flex-1 sm:rounded-xl sm:shadow-[0_24px_48px_-24px_rgb(27_26_74/0.6)]">
      <CallTop name={businessName} phase={call.phase} seconds={seconds} isCallback={isCallback} voiceOn={voiceOn} onToggleVoice={toggleVoice} />
      {call.problem && <div className="px-5 pt-4 sm:px-7"><Problem>{call.problem}</Problem></div>}
      {isBefore && (
        <BeforeCall isCallback={isCallback} isRinging={call.phase === "ringing"} ownerName={ownerName} hasSpeech={hasSpeech} languages={languages} onAnswer={answer} />
      )}
      {call.phase === "live" && <VoiceWave turn={turn} />}
      {!isBefore && <Transcript lines={call.lines} partial={partial} />}
      {call.phase === "live" && (
        <TalkBar languages={languages} firstLanguage={firstLanguage} openLine={hasSpeech ? call.listen : null} onSay={call.say} onTalkOver={call.interrupt} onPartial={setPartial} onHangUp={call.hangUp} />
      )}
      {call.phase === "ended" && <EndedCall callId={call.callId} callbackFor={callbackFor} ownerName={ownerName} isOwner={isOwner} onCallAgain={answer} />}
    </section>
  );
}
