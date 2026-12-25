import { useCallback, useEffect, useRef, useState } from "react";
import { messageOf, startPractice } from "@/lib/client-api";
import { PracticeLine, type Received } from "./practice-line";

export type Phase = "ready" | "ringing" | "live" | "ended";
type OnEvent = (event: Received, sound: Promise<ArrayBuffer | null> | null) => void;

interface Watcher {
  /** False once another call has started or the page has been left. */
  isNewest(): boolean;
  onLive(): void;
  onEvent: OnEvent;
  /** `wasAnswered` is false when it closed before the agent said a word. */
  onClose(code: number, wasAnswered: boolean): void;
}

/** Connects one call. Whatever it says once it isn't the newest any more is ignored. */
function connect(url: string, withVoice: boolean, watcher: Watcher): PracticeLine {
  let wasAnswered = false;
  const line: PracticeLine = new PracticeLine(url, {
    onOpen: () => {
      if (!watcher.isNewest()) return;
      if (!withVoice) line.send({ type: "voice", on: false });
      line.send({ type: "setup", sessionId: "practice", callSid: "practice", customParameters: {} });
      watcher.onLive();
    },
    onEvent: (event, sound) => {
      if (!watcher.isNewest()) return;
      if (event.type === "text") wasAnswered = true;
      watcher.onEvent(event, sound);
    },
    onClose: (code) => { if (watcher.isNewest()) watcher.onClose(code, wasAnswered); },
  });
  return line;
}

interface Options {
  businessId: string;
  callbackFor: string | null;
  onEvent: OnEvent;
}

/** The connection behind one practice call at a time. */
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

  const watch = useCallback((isNewest: () => boolean): Watcher => ({
    isNewest,
    onLive: () => setPhase("live"),
    onEvent: (event, sound) => {
      if (event.type === "end") setPhase("ended");
      if (event.type === "problem") setProblem(event.message);
      onEvent(event, sound);
    },
    onClose: (code, wasAnswered) => {
      const isCut = code !== 1000;
      setPhase(isCut && !wasAnswered ? "ready" : "ended");
      // The server's own reason, when it gave one, says more than ours.
      if (isCut) setProblem((given) => given ?? (wasAnswered ? "The practice call was cut off. Start it again." : "The call didn't connect. Try again."));
    },
  }), [onEvent]);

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
      line.current = connect(session.url, withVoice, watch(isNewest));
    } catch (error) {
      if (!isNewest()) return;
      setPhase("ready");
      setProblem(messageOf(error));
    }
  }, [businessId, callbackFor, watch]);

  const hangUp = useCallback(() => {
    line.current?.hangUp();
    setPhase((current) => (current === "ready" ? current : "ended"));
  }, []);

  return { line, phase, callId, problem, open, hangUp };
}
