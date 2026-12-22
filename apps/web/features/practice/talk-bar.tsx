"use client";

import { LANGUAGES, type LanguageCode } from "@pickup/core";
import { Mic, MicOff, PhoneOff, Send, Square } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/features/shell/button";
import { canListen, listenInBrowser } from "./browser-ears";
import type { EarHandlers, Listen } from "./ears";

interface TalkBarProps {
  languages: LanguageCode[];
  /** Keeps the microphone open like a phone call and works out the language. Null leaves one turn at a time to the browser. */
  openLine: Listen | null;
  onSay(text: string, lang: LanguageCode): void;
  onTalkOver(): void;
  onPartial(text: string): void;
  onHangUp(): void;
}

export function TalkBar({ languages, openLine, onSay, onTalkOver, onPartial, onHangUp }: TalkBarProps) {
  const [language, setLanguage] = useState<LanguageCode>(languages[0] ?? "en");
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [micProblem, setMicProblem] = useState<string | null>(null);
  const [micSupported, setMicSupported] = useState(false);
  const cancel = useRef<(() => void) | null>(null);

  function startMic() {
    setMicProblem(null);
    setListening(true);
    const handlers: EarHandlers = {
      onPartial: (spoken) => { if (openLine) onTalkOver(); onPartial(spoken); },
      onFinal: (spoken, heardIn) => { onPartial(""); onSay(spoken, languages.find((code) => code === heardIn) ?? language); },
      onStop: (problem) => { onPartial(""); setListening(false); setMicProblem(problem); },
    };
    cancel.current = openLine ? openLine(handlers) : listenInBrowser(language, handlers);
  }

  function toggleMic() {
    if (listening) { cancel.current?.(); return; }
    if (!openLine) onTalkOver();
    startMic();
  }

  useEffect(() => {
    setMicSupported(openLine !== null || canListen());
    // A phone call listens from the start.
    if (openLine) startMic();
    return () => cancel.current?.();
    // Once per call: this bar only exists while one is live.
  }, []);

  const micLabels = openLine ? { on: "Mute the microphone", off: "Turn on the microphone" } : { on: "Stop listening", off: "Speak" };
  const MicIcon = openLine ? (listening ? Mic : MicOff) : listening ? Square : Mic;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    onSay(text.trim(), language);
    setText("");
  }

  return (
    <div className="border-t border-rule bg-white p-4">
      {micProblem && <p role="alert" className="mb-3 text-sm font-medium text-urgent">{micProblem}</p>}
      {languages.length > 1 && (
        <fieldset className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <legend className="float-left mr-3 text-ink-soft">{openLine ? "Typing in" : "You're speaking"}</legend>
          {languages.map((code) => (
            <label key={code} lang={code} className="inline-flex min-h-8 items-center gap-1.5 font-medium">
              <input type="radio" name="speaking" className="accent-carbon" checked={language === code} onChange={() => setLanguage(code)} />
              {LANGUAGES[code].native}
            </label>
          ))}
        </fieldset>
      )}
      <form onSubmit={submit} className="flex gap-2">
        <input
          className="field min-w-0 flex-1" value={text} onChange={(event) => setText(event.target.value)}
          aria-label="Type what the caller says" placeholder={openLine && listening ? "Just talk, or type here" : micSupported ? "Speak, or type here" : "Type what a caller would say"}
          maxLength={500} autoComplete="off"
        />
        {text.trim() ? (
          <Button type="submit" className="px-3.5" aria-label="Say it"><Send aria-hidden className="size-5" /></Button>
        ) : (
          micSupported && (
            <Button tone={listening ? "answer" : "carbon"} className="px-3.5" onClick={toggleMic} aria-pressed={listening} aria-label={listening ? micLabels.on : micLabels.off}>
              <MicIcon aria-hidden className="size-5" />
            </Button>
          )
        )}
        <button type="button" onClick={onHangUp} className="inline-flex min-h-11 items-center gap-2 rounded-md bg-urgent px-4 font-semibold text-white hover:brightness-90">
          <PhoneOff aria-hidden className="size-5" /><span className="max-sm:sr-only">Hang up</span>
        </button>
      </form>
    </div>
  );
}
