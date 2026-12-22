import type { LanguageCode } from "@pickup/core";
import { WebSocket } from "ws";
import { SAMPLE_RATE, SpeechRefused, type Listener, type ListenHandlers, type Speech } from "./speech.js";
import { Turn } from "./turn.js";

/** Deepgram's Aura-2 voices. It has none for Hindi. */
const VOICES: Partial<Record<LanguageCode, string>> = { en: "aura-2-thalia-en", es: "aura-2-estrella-es" };
const SPEAK_WITHIN_MS = 5_000;
const CONNECT_WITHIN_MS = 5_000;
const CLOSE_WITHIN_MS = 3_000;
/** Deepgram hangs up after about 12 seconds of silence on the line, so we say we're still here. */
const KEEP_ALIVE_MS = 4_000;
/** The pause that ends a turn. People stop for breath in the middle of an address. */
const PAUSE_MS = 500;
/** About five seconds of sound, kept while the line opens or when Deepgram is slow to take it. */
const MAX_WAITING_BYTES = SAMPLE_RATE * 2 * 5;
/** Callers' words aren't kept to train anyone's models. */
const PRIVATE = { mip_opt_out: "true" };

function listenUrl(base: string, languages: readonly LanguageCode[]): URL {
  const url = new URL("/v1/listen", base.replace(/^http/, "ws"));
  const settings = {
    model: "nova-3",
    language: "multi",
    encoding: "linear16",
    sample_rate: String(SAMPLE_RATE),
    channels: "1",
    interim_results: "true",
    smart_format: "true",
    endpointing: String(PAUSE_MS),
    utterance_end_ms: "1000",
    ...PRIVATE,
  };
  for (const [name, value] of Object.entries(settings)) url.searchParams.set(name, value);
  for (const code of languages) url.searchParams.append("language_hint", code);
  return url;
}

function parse(frame: string): unknown {
  try {
    return JSON.parse(frame);
  } catch {
    return null;
  }
}

/** One stretch of listening, from the microphone going on to it going off. */
class DeepgramListener implements Listener {
  private readonly turn = new Turn();
  private readonly keepAlive: NodeJS.Timeout;
  private waiting: Buffer[] = [];
  private waitingBytes = 0;
  private problem: string | null = null;

  constructor(private readonly socket: WebSocket, private readonly handlers: ListenHandlers) {
    this.keepAlive = setInterval(() => this.tell("KeepAlive"), KEEP_ALIVE_MS);
    socket.on("open", () => {
      for (const sound of this.waiting) socket.send(sound);
      this.waiting = [];
    });
    socket.on("message", (data) => this.pass(this.turn.take(parse(data.toString()))));
    socket.on("error", (error) => { this.problem = error.message; });
    socket.on("close", (code) => {
      clearInterval(this.keepAlive);
      this.pass(this.turn.finish());
      handlers.onClosed(this.problem ?? (code === 1000 ? null : `closed with ${code}`));
    });
  }

  hear(sound: Buffer): void {
    if (this.socket.readyState === WebSocket.OPEN) {
      if (this.socket.bufferedAmount <= MAX_WAITING_BYTES) this.socket.send(sound);
      return;
    }
    if (this.socket.readyState !== WebSocket.CONNECTING || this.waitingBytes + sound.length > MAX_WAITING_BYTES) return;
    this.waiting.push(sound);
    this.waitingBytes += sound.length;
  }

  stop(): void {
    if (this.socket.readyState === WebSocket.CONNECTING) return this.socket.terminate();
    this.tell("CloseStream");
    setTimeout(() => this.socket.terminate(), CLOSE_WITHIN_MS).unref();
  }

  private pass(heard: ReturnType<Turn["take"]>): void {
    if (heard) this.handlers.onHeard(heard);
  }

  private tell(type: "KeepAlive" | "CloseStream"): void {
    if (this.socket.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify({ type }));
  }
}

export class Deepgram implements Speech {
  private readonly headers: { authorization: string };

  constructor(apiKey: string, private readonly base = "https://api.deepgram.com") {
    this.headers = { authorization: `Token ${apiKey}` };
  }

  speaks(lang: LanguageCode): boolean {
    return VOICES[lang] !== undefined;
  }

  async speak(text: string, lang: LanguageCode): Promise<Buffer> {
    const model = VOICES[lang];
    if (!model) throw new Error(`No voice for ${lang}`);
    const url = new URL("/v1/speak", this.base);
    url.search = new URLSearchParams({ model, encoding: "mp3", ...PRIVATE }).toString();
    const response = await fetch(url, {
      method: "POST",
      headers: { ...this.headers, "content-type": "application/json" },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(SPEAK_WITHIN_MS),
    });
    // Its error messages can quote the text, which may hold a caller's words.
    if (!response.ok) throw new SpeechRefused(`Deepgram wouldn't speak (status ${response.status})`);
    return Buffer.from(await response.arrayBuffer());
  }

  listen(languages: readonly LanguageCode[], handlers: ListenHandlers): Listener {
    const socket = new WebSocket(listenUrl(this.base, languages), { headers: this.headers, handshakeTimeout: CONNECT_WITHIN_MS });
    return new DeepgramListener(socket, handlers);
  }
}
