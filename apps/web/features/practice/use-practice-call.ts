"use client";

import { LANGUAGES, toLanguageCode, type LanguageCode } from "@pickup/core";
import { useCallback, useRef, useState } from "react";
import { withReply, type Line } from "./call-lines";
import type { Received } from "./practice-line";
import { ServerEars } from "./server-ears";
import { useCallLine } from "./use-call-line";
import { useSpeaker } from "./use-speaker";

interface Options {
  businessId: string;
  callbackFor: string | null;
}

/** One practice call: what's been said, whose turn it is, and the caller's side of the line. */
export function usePracticeCall({ businessId, callbackFor }: Options) {
  const [lines, setLines] = useState<Line[]>([]);
  const ears = useRef<ServerEars | null>(null);
  const { speaker, speaking, wake, turn } = useSpeaker();

  const receive = useCallback((event: Received, sound: Promise<ArrayBuffer | null> | null) => {
    ears.current?.receive(event);
    if (event.type === "rule") setLines((current) => [...current, { id: crypto.randomUUID(), kind: "rule", firing: event.firing }]);
    if (event.type !== "text" || !event.token.trim()) return;
    const lang = toLanguageCode(event.lang) ?? "en";
    const text = event.token.trim();
    setLines((current) => withReply(current, text, lang));
    speaker.current?.say({ text, locale: LANGUAGES[lang].locale, sound });
  }, [speaker]);

  const { line, phase, callId, problem, open, hangUp: closeLine } = useCallLine({ businessId, callbackFor, onEvent: receive });
  ears.current ??= new ServerEars(() => line.current);

  const answer = useCallback((withVoice: boolean) => {
    setLines([]);
    wake(withVoice);
    void open(withVoice);
  }, [open, wake]);

  const hangUp = useCallback(() => {
    speaker.current?.stop();
    closeLine();
  }, [closeLine, speaker]);

  /** Cuts the agent off, telling the server how much was heard. */
  const interrupt = useCallback(() => {
    const cut = speaker.current?.interrupt();
    if (cut) line.current?.send({ type: "interrupt", utteranceUntilInterrupt: cut.heard, durationUntilInterruptMs: cut.ms });
  }, [line, speaker]);

  const say = useCallback((text: string, lang: LanguageCode) => {
    interrupt();
    setLines((current) => [...current, { id: crypto.randomUUID(), kind: "caller", text, lang }]);
    line.current?.send({ type: "prompt", voicePrompt: text, lang: LANGUAGES[lang].locale, last: true });
  }, [line, interrupt]);

  const setVoice = useCallback((on: boolean) => {
    turn(on);
    line.current?.send({ type: "voice", on });
  }, [line, turn]);

  return { phase, lines, callId, speaking, problem, answer, hangUp, say, interrupt, setVoice, listen: ears.current.listen };
}
