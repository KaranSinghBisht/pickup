import type { LanguageCode } from "@pickup/core";
import { LANGUAGES } from "@pickup/core";

export interface SpokenSentence {
  id: string;
  text: string;
  locale: string;
}

function pickVoice(locale: string): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  const language = locale.split("-")[0];
  return (
    voices.find((voice) => voice.lang.replace("_", "-") === locale) ??
    voices.find((voice) => voice.lang.startsWith(`${language}`)) ??
    null
  );
}

/** Speaks the agent's sentences in order with the browser's own voice. */
export class Speaker {
  private queue: SpokenSentence[] = [];
  private current: { sentence: SpokenSentence; startedAt: number; heard: number } | null = null;
  private spoken: string[] = [];
  private startedAt = 0;
  enabled = true;

  constructor(private readonly onChange: (speaking: boolean) => void) {}

  static supported(): boolean {
    return typeof window !== "undefined" && "speechSynthesis" in window;
  }

  say(sentence: SpokenSentence): void {
    if (!this.enabled || !Speaker.supported()) return;
    this.queue.push(sentence);
    if (!this.current) this.next();
  }

  /** Stops at once. Returns what the caller had heard, or null if nothing was playing. */
  interrupt(): { heard: string; ms: number } | null {
    if (!this.current) return null;
    const { sentence, heard } = this.current;
    const partial = sentence.text.slice(0, heard).trim();
    const result = { heard: [...this.spoken, partial].filter(Boolean).join(" "), ms: Date.now() - this.startedAt };
    this.stop();
    return result;
  }

  stop(): void {
    this.queue = [];
    this.current = null;
    this.spoken = [];
    if (Speaker.supported()) window.speechSynthesis.cancel();
    this.onChange(false);
  }

  private next(): void {
    const sentence = this.queue.shift();
    if (!sentence) {
      this.current = null;
      this.spoken = [];
      this.onChange(false);
      return;
    }
    if (!this.current) this.startedAt = Date.now();
    const playing = { sentence, startedAt: Date.now(), heard: 0 };
    this.current = playing;
    const utterance = new SpeechSynthesisUtterance(sentence.text);
    utterance.lang = sentence.locale;
    utterance.voice = pickVoice(sentence.locale);
    utterance.onboundary = (event) => { playing.heard = event.charIndex; };
    const finish = () => {
      if (this.current !== playing) return;
      this.spoken.push(sentence.text);
      this.next();
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    this.onChange(true);
    window.speechSynthesis.speak(utterance);
  }
}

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

export interface ListenHandlers {
  onPartial(text: string): void;
  onFinal(text: string): void;
  onStop(problem: string | null): void;
}

const LISTEN_PROBLEMS: Record<string, string> = {
  "not-allowed": "The microphone is blocked. Allow it in your browser's address bar, or type instead.",
  "audio-capture": "No microphone was found. Type instead.",
  network: "Your browser couldn't reach its speech service. Type instead.",
};

/** Listens for one turn of speech. Returns a function that cancels it. */
export function listen(language: LanguageCode, handlers: ListenHandlers): () => void {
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
    if (result?.isFinal) handlers.onFinal(text);
    else handlers.onPartial(text);
  };
  recognition.onerror = ({ error }) => { problem = LISTEN_PROBLEMS[error] ?? null; };
  recognition.onend = () => handlers.onStop(problem);
  recognition.start();
  return () => recognition.abort();
}
