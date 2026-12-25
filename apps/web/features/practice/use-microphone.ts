"use client";

import type { LanguageCode } from "@pickup/core";
import { useEffect, useRef, useState } from "react";
import { canListen, listenInBrowser } from "./browser-ears";
import type { EarHandlers, Listen } from "./ears";

interface MicrophoneOptions {
  languages: LanguageCode[];
  /** The language chosen for typing, used when the heard one isn't known. */
  language: LanguageCode;
  /** Keeps the microphone open like a phone call and works out the language. Null leaves one turn at a time to the browser. */
  openLine: Listen | null;
  onSay(text: string, lang: LanguageCode): void;
  onTalkOver(): void;
  onPartial(text: string): void;
}

/** The caller's microphone, for as long as the call is live. */
export function useMicrophone({ languages, language, openLine, onSay, onTalkOver, onPartial }: MicrophoneOptions) {
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [supported, setSupported] = useState(false);
  const cancel = useRef<(() => void) | null>(null);
  // The microphone stays open while the caller picks another language, so what it hears needs the newest choice.
  const chosen = useRef(language);
  useEffect(() => { chosen.current = language; }, [language]);

  function start() {
    setProblem(null);
    setListening(true);
    const handlers: EarHandlers = {
      onPartial: (spoken) => { if (openLine) onTalkOver(); onPartial(spoken); },
      onFinal: (spoken, heardIn) => { onPartial(""); onSay(spoken, languages.find((code) => code === heardIn) ?? chosen.current); },
      onStop: (reason) => { onPartial(""); setListening(false); setProblem(reason); },
    };
    cancel.current = openLine ? openLine(handlers) : listenInBrowser(language, handlers);
  }

  function toggle() {
    if (listening) { cancel.current?.(); return; }
    if (!openLine) onTalkOver();
    start();
  }

  useEffect(() => {
    setSupported(openLine !== null || canListen());
    // A phone call listens from the start.
    if (openLine) start();
    return () => cancel.current?.();
    // Once per call: the talk bar only exists while one is live.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { listening, problem, supported, toggle };
}
