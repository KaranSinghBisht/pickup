import { LANGUAGES, type LanguageCode } from "@pickup/core";
import type { EarHandlers } from "./ears";

interface RecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}
type RecognitionClass = new () => Recognition;

function recognitionClass(): RecognitionClass | null {
  if (typeof window === "undefined") return null;
  const scope = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

export const canListen = () => recognitionClass() !== null;

const LISTEN_PROBLEMS: Record<string, string> = {
  "not-allowed": "The microphone is blocked. Allow it in your browser's address bar, or type instead.",
  "audio-capture": "No microphone was found. Type instead.",
  network: "Your browser couldn't reach its speech service. Type instead.",
};

/** Listens for one turn with the browser's own ears. Returns a function that cancels it. */
export function listenInBrowser(language: LanguageCode, handlers: EarHandlers): () => void {
  const RecognitionImpl = recognitionClass();
  if (!RecognitionImpl) {
    handlers.onStop("This browser can't listen. Type instead, or use Chrome.");
    return () => undefined;
  }
  const recognition = new RecognitionImpl();
  let problem: string | null = null;
  recognition.lang = LANGUAGES[language].locale;
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.onresult = (event) => {
    const result = event.results[event.resultIndex];
    const text = result?.[0]?.transcript.trim() ?? "";
    if (!text) return;
    if (result?.isFinal) handlers.onFinal(text, language);
    else handlers.onPartial(text);
  };
  recognition.onerror = ({ error }) => { problem = LISTEN_PROBLEMS[error] ?? null; };
  recognition.onend = () => handlers.onStop(problem);
  recognition.start();
  return () => recognition.abort();
}
