"use client";

import { LANGUAGES, toLanguageCode, type LanguageCode, type RuleFiring } from "@pickup/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { messageOf, startPractice } from "@/lib/client-api";
import { PracticeLine, type Received } from "./practice-line";
import { ServerEars } from "./server-ears";
import { Speaker } from "./speaker";

export type Line =
  | { id: string; kind: "agent" | "caller"; text: string; lang: LanguageCode }
  | { id: string; kind: "rule"; firing: RuleFiring };

export type Phase = "ready" | "ringing" | "live" | "ended";

/** One bubble per turn: sentences arrive one at a time, but they're one reply. */
function withReply(lines: Line[], reply: Extract<Line, { kind: "agent" | "caller" }>): Line[] {
  const last = lines.at(-1);
  if (last?.kind !== "agent" || last.lang !== reply.lang) return [...lines, reply];
  return [...lines.slice(0, -1), { ...last, text: `${last.text} ${reply.text}` }];
}

interface Options {
  businessId: string;
  callbackFor: string | null;
}

export function usePracticeCall({ businessId, callbackFor }: Options) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [lines, setLines] = useState<Line[]>([]);
  const [callId, setCallId] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const line = useRef<PracticeLine | null>(null);
  const ears = useRef<ServerEars | null>(null);
  ears.current ??= new ServerEars(() => line.current);
  const speaker = useRef<Speaker | null>(null);

  const add = useCallback((line: Line) => setLines((current) => [...current, line]), []);

  const hangUp = useCallback(() => {
    speaker.current?.stop();
    line.current?.hangUp();
    setPhase((current) => (current === "ready" ? current : "ended"));
  }, []);

  useEffect(() => () => { speaker.current?.close(); line.current?.hangUp(); }, []);

  const receive = useCallback((event: Received, sound: Promise<ArrayBuffer | null> | null) => {
    ears.current?.receive(event);
    if (event.type === "end") setPhase("ended");
    if (event.type === "problem") setProblem(event.message);
    if (event.type === "rule") add({ id: crypto.randomUUID(), kind: "rule", firing: event.firing });
    if (event.type !== "text" || !event.token.trim()) return;
    const lang = toLanguageCode(event.lang) ?? "en";
    const id = crypto.randomUUID();
    const text = event.token.trim();
    setLines((current) => withReply(current, { id, kind: "agent", text, lang }));
    speaker.current?.say({ text, locale: LANGUAGES[lang].locale, sound });
  }, [add]);

  const answer = useCallback(async (withVoice: boolean) => {
    setProblem(null);
    setLines([]);
    setPhase("ringing");
    speaker.current ??= new Speaker(setSpeaking);
    speaker.current.stop();
    speaker.current.enabled = withVoice;
    speaker.current.unlock();
    try {
      const session = await startPractice(businessId, callbackFor);
      setCallId(session.callId);
      const opened = new PracticeLine(session.url, {
        onOpen: () => {
          if (!withVoice) opened.send({ type: "voice", on: false });
          opened.send({ type: "setup", sessionId: "practice", callSid: "practice", customParameters: {} });
          setPhase("live");
        },
        onEvent: receive,
        onClose: (code) => {
          setPhase("ended");
          if (code !== 1000) setProblem("The practice call was cut off. Start it again.");
        },
      });
      line.current = opened;
    } catch (error) {
      setPhase("ready");
      setProblem(messageOf(error));
    }
  }, [businessId, callbackFor, receive]);

  /** Cuts the agent off, telling the server how much was heard. */
  const interrupt = useCallback(() => {
    const cut = speaker.current?.interrupt();
    if (cut) line.current?.send({ type: "interrupt", utteranceUntilInterrupt: cut.heard, durationUntilInterruptMs: cut.ms });
  }, []);

  const say = useCallback((text: string, lang: LanguageCode) => {
    interrupt();
    add({ id: crypto.randomUUID(), kind: "caller", text, lang });
    line.current?.send({ type: "prompt", voicePrompt: text, lang: LANGUAGES[lang].locale, last: true });
  }, [add, interrupt]);

  const setVoice = useCallback((on: boolean) => {
    if (!speaker.current) return;
    speaker.current.enabled = on;
    if (!on) speaker.current.stop();
    line.current?.send({ type: "voice", on });
  }, []);

  return { phase, lines, callId, speaking, problem, answer, hangUp, say, interrupt, setVoice, listen: ears.current.listen };
}
