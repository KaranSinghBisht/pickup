import { useCallback, useEffect, useRef, useState } from "react";
import { Speaker } from "./speaker";

/** The agent's voice, for as long as the page is open. */
export function useSpeaker() {
  const [speaking, setSpeaking] = useState(false);
  const speaker = useRef<Speaker | null>(null);
  useEffect(() => () => speaker.current?.close(), []);

  /** Browsers only allow sound that follows a press, so this has to run from one. */
  const wake = useCallback((isOn: boolean) => {
    speaker.current ??= new Speaker(setSpeaking);
    speaker.current.stop();
    speaker.current.enabled = isOn;
    speaker.current.unlock();
  }, []);

  const turn = useCallback((isOn: boolean) => {
    if (!speaker.current) return;
    speaker.current.enabled = isOn;
    if (!isOn) speaker.current.stop();
  }, []);

  return { speaker, speaking, wake, turn };
}
