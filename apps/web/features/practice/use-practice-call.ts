"use client";

import { LANGUAGES, PracticeEvent, toLanguageCode, type LanguageCode, type RuleFiring } from "@pickup/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { messageOf, startPractice } from "@/lib/client-api";
import { Speaker } from "./speech";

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
  const socket = useRef<WebSocket | null>(null);
  const speaker = useRef<Speaker | null>(null);

  const add = useCallback((line: Line) => setLines((current) => [...current, line]), []);

  const hangUp = useCallback(() => {
    speaker.current?.stop();
    socket.current?.close(1000);
    setPhase((current) => (current === "ready" ? current : "ended"));
  }, []);

  useEffect(() => () => { speaker.current?.stop(); socket.current?.close(1000); }, []);

  const receive = useCallback((raw: string) => {
    const parsed = PracticeEvent.safeParse(JSON.parse(raw));
    if (!parsed.success) return;
    const event = parsed.data;
    if (event.type === "end") setPhase("ended");
    if (event.type === "problem") setProblem(event.message);
    if (event.type === "rule") add({ id: crypto.randomUUID(), kind: "rule", firing: event.firing });
    if (event.type !== "text" || !event.token.trim()) return;
    const lang = toLanguageCode(event.lang) ?? "en";
    const id = crypto.randomUUID();
    const text = event.token.trim();
    setLines((current) => withReply(current, { id, kind: "agent", text, lang }));
    speaker.current?.say({ id, text, locale: LANGUAGES[lang].locale });
  }, [add]);

  const answer = useCallback(async (withVoice: boolean) => {
    setProblem(null);
    setLines([]);
    setPhase("ringing");
    speaker.current = new Speaker(setSpeaking);
    speaker.current.enabled = withVoice;
    try {
      const session = await startPractice(businessId, callbackFor);
      setCallId(session.callId);
      const ws = new WebSocket(session.url);
      socket.current = ws;
      ws.onopen = () => {
        ws.send(JSON.stringify({ type: "setup", sessionId: "practice", callSid: "practice", customParameters: {} }));
        setPhase("live");
      };
      ws.onmessage = (message) => receive(String(message.data));
      ws.onclose = (event) => {
        setPhase("ended");
        if (event.code !== 1000) setProblem("The practice call was cut off. Start it again.");
      };
    } catch (error) {
      setPhase("ready");
      setProblem(messageOf(error));
    }
  }, [businessId, callbackFor, receive]);

  /** Cuts the agent off, telling the server how much was heard. */
  const interrupt = useCallback(() => {
    const cut = speaker.current?.interrupt();
    if (cut && socket.current?.readyState === WebSocket.OPEN) {
      socket.current.send(JSON.stringify({
        type: "interrupt", utteranceUntilInterrupt: cut.heard, durationUntilInterruptMs: cut.ms,
      }));
    }
  }, []);

  const say = useCallback((text: string, lang: LanguageCode) => {
    if (socket.current?.readyState !== WebSocket.OPEN) return;
    interrupt();
    add({ id: crypto.randomUUID(), kind: "caller", text, lang });
    socket.current.send(JSON.stringify({ type: "prompt", voicePrompt: text, lang: LANGUAGES[lang].locale, last: true }));
  }, [add, interrupt]);

  const setVoice = useCallback((on: boolean) => {
    if (!speaker.current) return;
    speaker.current.enabled = on;
    if (!on) speaker.current.stop();
  }, []);

  return { phase, lines, callId, speaking, problem, answer, hangUp, say, interrupt, setVoice };
}
