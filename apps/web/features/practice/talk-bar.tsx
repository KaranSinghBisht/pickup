"use client";

import type { LanguageCode } from "@pickup/core";
import { Mic, MicOff, PhoneOff, Send, Square } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { Listen } from "./ears";
import { LanguageChoice } from "./language-choice";
import { useMicrophone } from "./use-microphone";

interface TalkBarProps {
  languages: LanguageCode[];
  firstLanguage: LanguageCode;
  /** Keeps the microphone open like a phone call. Null leaves one turn at a time to the browser. */
  openLine: Listen | null;
  onSay(text: string, lang: LanguageCode): void;
  onTalkOver(): void;
  onPartial(text: string): void;
  onHangUp(): void;
}

const ROUND = "grid size-12 shrink-0 place-items-center rounded-full transition-colors";

function MicButton({ listening, staysOpen, onToggle }: { listening: boolean; staysOpen: boolean; onToggle(): void }) {
  const labels = staysOpen ? { on: "Mute the microphone", off: "Turn on the microphone" } : { on: "Stop listening", off: "Speak" };
  const Icon = staysOpen ? (listening ? Mic : MicOff) : listening ? Square : Mic;
  return (
    <button
      type="button" onClick={onToggle} aria-pressed={listening} aria-label={listening ? labels.on : labels.off}
      className={`${ROUND} ${listening ? "bg-slip text-carbon" : "bg-white text-carbon hover:bg-slip-pale"}`}
    >
      <Icon aria-hidden className="size-5" />
    </button>
  );
}

function placeholder(isOpen: boolean, canSpeak: boolean): string {
  if (isOpen) return "Just talk, or type here";
  return canSpeak ? "Speak, or type here" : "Type what a caller would say";
}

/** The caller's side of the call: their language, their words, the microphone and the red button. */
export function TalkBar({ languages, firstLanguage, openLine, onSay, onTalkOver, onPartial, onHangUp }: TalkBarProps) {
  const [language, setLanguage] = useState<LanguageCode>(firstLanguage);
  const [text, setText] = useState("");
  const mic = useMicrophone({ languages, language, openLine, onSay, onTalkOver, onPartial });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    onSay(text.trim(), language);
    setText("");
  }

  return (
    <div className="bg-carbon-deep px-4 pt-3.5 pb-4 sm:px-6">
      {mic.problem && <p role="alert" className="mb-3 rounded-[3px] bg-slip-pale px-3 py-2 text-sm font-medium text-urgent">{mic.problem}</p>}
      {languages.length > 1 && <LanguageChoice legend={openLine ? "Typing in" : "You're speaking"} languages={languages} selected={language} onSelect={setLanguage} />}
      <form onSubmit={submit} className="flex items-center gap-2">
        <input
          className="field h-12 min-w-0 flex-1" value={text} onChange={(event) => setText(event.target.value)}
          aria-label="Type what the caller says" placeholder={placeholder(openLine !== null && mic.listening, mic.supported)}
          maxLength={500} autoComplete="off"
        />
        {text.trim()
          ? <button type="submit" aria-label="Say it" className={`${ROUND} bg-white text-carbon hover:bg-slip-pale`}><Send aria-hidden className="size-5" /></button>
          : mic.supported && <MicButton listening={mic.listening} staysOpen={openLine !== null} onToggle={mic.toggle} />}
        <button type="button" onClick={onHangUp} className="level inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-urgent px-5 font-semibold text-white hover:brightness-90 max-sm:w-12 max-sm:justify-center max-sm:px-0">
          <PhoneOff aria-hidden className="size-5" /><span className="max-sm:sr-only">Hang up</span>
        </button>
      </form>
    </div>
  );
}
