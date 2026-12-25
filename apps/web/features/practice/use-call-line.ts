import { useCallback, useEffect, useRef, useState } from "react";
import { messageOf, startPractice } from "@/lib/client-api";
import { PracticeLine, type Received } from "./practice-line";

export type Phase = "ready" | "ringing" | "live" | "ended";

interface Options {
  businessId: string;
  callbackFor: string | null;
  onEvent(event: Received, sound: Promise<ArrayBuffer | null> | null): void;
}

/**
 * The connection behind one practice call at a time. Every call has its number, and only the newest may change
 * anything: one that connects or closes late, or after the page is left, is ignored.
 */
export function useCallLine({ businessId, callbackFor, onEvent }: Options) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [callId, setCallId] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const line = useRef<PracticeLine | null>(null);
  const newest = useRef(0);

  useEffect(() => () => {
    newest.current += 1;
    line.current?.hangUp();
  }, []);

  const open = useCallback(async (withVoice: boolean) => {
    const mine = ++newest.current;
    const isNewest = () => newest.current === mine;
    line.current?.hangUp();
    setProblem(null);
    setPhase("ringing");
    try {
      const session = await startPractice(businessId, callbackFor);
      if (!isNewest()) return;
      setCallId(session.callId);
      const opened = new PracticeLine(session.url, {
        onOpen: () => {
          if (!isNewest()) return;
          if (!withVoice) opened.send({ type: "voice", on: false });
          opened.send({ type: "setup", sessionId: "practice", callSid: "practice", customParameters: {} });
          setPhase("live");
        },
        onEvent: (event, sound) => {
          if (!isNewest()) return;
          if (event.type === "end") setPhase("ended");
          if (event.type === "problem") setProblem(event.message);
          onEvent(event, sound);
        },
        onClose: (code) => {
          if (!isNewest()) return;
          setPhase("ended");
          if (code !== 1000) setProblem("The practice call was cut off. Start it again.");
        },
      });
      line.current = opened;
    } catch (error) {
      if (!isNewest()) return;
      setPhase("ready");
      setProblem(messageOf(error));
    }
  }, [businessId, callbackFor, onEvent]);

  const hangUp = useCallback(() => {
    line.current?.hangUp();
    setPhase((current) => (current === "ready" ? current : "ended"));
  }, []);

  return { line, phase, callId, problem, open, hangUp };
}
