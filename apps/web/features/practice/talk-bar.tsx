"use client";

import { LANGUAGES, type LanguageCode } from "@pickup/core";
import { Mic, PhoneOff, Send, Square } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/features/shell/button";
import { canListen, listen } from "./speech";

interface TalkBarProps {
  languages: LanguageCode[];
  onSay(text: string, lang: LanguageCode): void;
  onTalkOver(): void;
  onPartial(text: string): void;
  onHangUp(): void;
}

export function TalkBar({ languages, onSay, onTalkOver, onPartial, onHangUp }: TalkBarProps) {
  const [language, setLanguage] = useState<LanguageCode>(languages[0] ?? "en");
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [micProblem, setMicProblem] = useState<string | null>(null);
  const [micSupported, setMicSupported] = useState(false);
  const cancel = useRef<(() => void) | null>(null);

  useEffect(() => { setMicSupported(canListen()); return () => cancel.current?.(); }, []);

  function toggleMic() {
    if (listening) { cancel.current?.(); return; }
    onTalkOver();
    setMicProblem(null);
    setListening(true);
    cancel.current = listen(language, {
      onPartial,
      onFinal: (spoken) => { onPartial(""); onSay(spoken, language); },
      onStop: (problem) => { onPartial(""); setListening(false); setMicProblem(problem); },
    });
  }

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
          <legend className="float-left mr-3 text-ink-soft">You're speaking</legend>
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
          aria-label="Type what the caller says" placeholder={micSupported ? "Speak, or type here" : "Type what a caller would say"}
          maxLength={500} autoComplete="off"
        />
        {text.trim() ? (
          <Button type="submit" className="px-3.5" aria-label="Say it"><Send aria-hidden className="size-5" /></Button>
        ) : (
          micSupported && (
            <Button tone={listening ? "answer" : "carbon"} className="px-3.5" onClick={toggleMic} aria-pressed={listening} aria-label={listening ? "Stop listening" : "Speak"}>
              {listening ? <Square aria-hidden className="size-5" /> : <Mic aria-hidden className="size-5" />}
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
