export interface Sentence {
  text: string;
  locale: string;
  /** Its sound, when the server speaks. Null, or nothing in it, means the browser should. */
  sound: Promise<ArrayBuffer | null> | null;
}

/** A sentence being spoken. */
export interface Playing {
  /** Settles when it ends, however it ends. */
  done: Promise<void>;
  /** How much of the text has been heard. */
  heard(): string;
  stop(): void;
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

/** The browser's own voice. */
export function speakInBrowser({ text, locale }: Sentence): Playing {
  if (!("speechSynthesis" in window)) return { done: Promise.resolve(), heard: () => text, stop: () => undefined };
  let reached = 0;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = locale;
  utterance.voice = pickVoice(locale);
  utterance.onboundary = (event) => { reached = event.charIndex; };
  const done = new Promise<void>((resolve) => {
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
  });
  window.speechSynthesis.speak(utterance);
  return { done, heard: () => text.slice(0, reached).trim(), stop: () => window.speechSynthesis.cancel() };
}

/** Sound from the server. How far it got is worked out from the time, to the last whole word. */
export function playSound(context: AudioContext, sound: AudioBuffer, text: string): Playing {
  const source = context.createBufferSource();
  source.buffer = sound;
  source.connect(context.destination);
  const startedAt = context.currentTime;
  const done = new Promise<void>((resolve) => { source.onended = () => resolve(); });
  source.start();
  const heard = () => {
    const share = Math.min(1, (context.currentTime - startedAt) / sound.duration);
    return share === 1 ? text : text.slice(0, Math.floor(text.length * share)).replace(/\S*$/, "").trim();
  };
  return { done, heard, stop: () => source.stop() };
}
