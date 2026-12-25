import type { LanguageCode, PracticeEvent } from "@pickup/core";
import type { WebSocket } from "ws";
import { z } from "zod";
import type { Log } from "../call/session.js";
import { describeError } from "../errors.js";
import type { Reserve, Spending } from "../limits/daily.js";
import { cutOff } from "../limits/sockets.js";
import { SlidingWindow } from "../limits/window.js";
import { costOfListening, costOfSpeaking } from "../speech/cost.js";
import { SAMPLE_RATE, SpeechRefused, type Listener, type Speech } from "../speech/speech.js";

/** What the page asks for, beside the messages a phone call would send. */
const Control = z.discriminatedUnion("type", [
  z.object({ type: z.literal("listen"), on: z.boolean() }),
  z.object({ type: z.literal("voice"), on: z.boolean() }),
  z.object({ type: z.literal("interrupt") }),
]);
type Said = Extract<PracticeEvent, { type: "text" }>;

const BYTES_PER_SECOND = SAMPLE_RATE * 2;
/** The page sends ten pieces of sound a second, each a tenth of a second long. */
const PIECE_BYTES = BYTES_PER_SECOND / 10;
const PIECES_PER_MINUTE = 1_200;
/** After the speech service fails, the page uses its own voice for a while, so nobody waits on it for every sentence. */
const REST_AFTER_FAILURE_MS = 10_000;
/** Each start opens a line to the speech service, so muting over and over is limited. */
const LISTENS_PER_MINUTE = 20;
const NOTHING = Buffer.alloc(0);

export interface SoundDeps {
  speech: Speech;
  languages: readonly LanguageCode[];
  /** Holds money from the day's budget before any is spent. */
  reserve: Reserve;
  /** The longest a call may last, so the most it can listen. */
  maxSeconds: number;
  log: Log;
}

interface Ears {
  /** Null until the money for the line is set aside. */
  listener: Listener | null;
  /** Sound that came before the line was open. */
  waiting: Buffer[];
  spending: Promise<Spending>;
  bytes: number;
}

/**
 * Gives one practice call a voice and ears.
 *
 * Every text event marked `voiced` is followed, in order, by one binary frame
 * holding its sound. An empty frame means the page should use its own voice.
 */
export class PracticeSound {
  private readonly pieces = new SlidingWindow(PIECES_PER_MINUTE, 60_000);
  private readonly listens = new SlidingWindow(LISTENS_PER_MINUTE, 60_000);
  private frames: Promise<void> = Promise.resolve();
  /** Goes up when the caller talks over the agent, so sentences nobody will hear aren't paid for. */
  private round = 0;
  private wantsVoice = true;
  private restsUntil = 0;
  private hasEnded = false;
  private ears: Ears | null = null;

  constructor(private readonly socket: WebSocket, private readonly deps: SoundDeps) {
    socket.on("message", (data, isBinary) => {
      if (socket.readyState !== socket.OPEN) return this.stopListening();
      if (isBinary) this.hear(data as Buffer);
      else this.control(data.toString());
    });
    socket.once("close", () => this.stopListening());
  }

  /** Sends a sentence at once, and its sound as soon as it's ready. */
  say(event: Said): void {
    const lang = this.deps.languages.find((code) => code === event.lang);
    if (!this.wantsVoice || !lang || !event.token.trim() || !this.deps.speech.speaks(lang)) return this.send(JSON.stringify(event));
    this.send(JSON.stringify({ ...event, voiced: true }));
    const { round } = this;
    // One at a time, because the speech service only takes so many at once from everyone.
    this.frames = this.frames.then(async () => this.send(await this.soundOf(event.token.trim(), lang, round)));
  }

  /** Settles once every sentence so far has its sound. */
  async finished(): Promise<void> {
    await this.frames;
  }

  /** Stops for good when the call ends, because the page may never hang up. */
  endListening(): void {
    this.hasEnded = true;
    this.stopListening();
  }

  private async soundOf(text: string, lang: LanguageCode, round: number): Promise<Buffer> {
    const { speech, reserve, log } = this.deps;
    const isWanted = () => round === this.round && this.socket.readyState === this.socket.OPEN;
    if (!isWanted() || Date.now() < this.restsUntil) return NOTHING;
    let spending: Spending | null = null;
    try {
      spending = await reserve(costOfSpeaking(text));
      if (isWanted()) return await speech.speak(text, lang);
      await spending.settle(0);
      return NOTHING;
    } catch (error) {
      this.restsUntil = Date.now() + REST_AFTER_FAILURE_MS;
      if (error instanceof SpeechRefused) await spending?.settle(0);
      log.warn({ problem: describeError(error) }, "The page will use its own voice for a sentence");
      return NOTHING;
    }
  }

  private control(frame: string): void {
    const message = Control.safeParse(parse(frame)).data;
    if (message?.type === "voice") this.wantsVoice = message.on;
    if (message?.type === "interrupt" || (message?.type === "voice" && !message.on)) this.round += 1;
    if (message?.type !== "listen") return;
    if (message.on) this.startListening();
    else this.stopListening();
  }

  private startListening(): void {
    if (this.ears || this.hasEnded) return;
    if (!this.listens.take("listens")) return this.sendEvent({ type: "deaf", failed: true });
    const { reserve, maxSeconds, log } = this.deps;
    const ears: Ears = { listener: null, waiting: [], spending: reserve(costOfListening(maxSeconds)), bytes: 0 };
    this.ears = ears;
    ears.spending
      .then(() => this.openLine(ears))
      .catch((error: unknown) => {
        log.warn({ problem: describeError(error) }, "Listening couldn't start");
        if (this.ears !== ears) return;
        this.stopListening();
        this.sendEvent({ type: "deaf", failed: true });
      });
  }

  private openLine(ears: Ears): void {
    // They may have muted, or hung up, while the money was being set aside.
    if (this.ears !== ears) return;
    const { speech, languages, log } = this.deps;
    const listener = speech.listen(languages, {
      onHeard: ({ text, isFinal, lang }) => this.sendEvent({ type: "heard", text, final: isFinal, lang }),
      onClosed: (problem) => {
        if (problem) log.warn({ problem }, "Listening stopped");
        // The microphone may have been turned off and on again since.
        if (this.ears && this.ears.listener !== listener) return;
        this.stopListening();
        this.sendEvent({ type: "deaf", failed: problem !== null });
      },
    });
    ears.listener = listener;
    for (const sound of ears.waiting.splice(0)) listener.hear(sound);
  }

  private stopListening(): void {
    const { ears } = this;
    if (!ears) return;
    this.ears = null;
    ears.listener?.stop();
    const spent = costOfListening(ears.bytes / BYTES_PER_SECOND);
    // Without the money there's nothing to give back, and that was already logged.
    ears.spending.then((spending) => spending.settle(spent), () => undefined);
  }

  private hear(sound: Buffer): void {
    if (sound.length > PIECE_BYTES || !this.pieces.take("pieces")) return cutOff(this.socket, "Too much sound");
    const { ears } = this;
    if (!ears) return;
    if (ears.bytes / BYTES_PER_SECOND >= this.deps.maxSeconds) return this.stopListening();
    ears.bytes += sound.length;
    if (ears.listener) ears.listener.hear(sound);
    else ears.waiting.push(sound);
  }

  private sendEvent(event: PracticeEvent): void {
    this.send(JSON.stringify(event));
  }

  private send(frame: string | Buffer): void {
    if (this.socket.readyState === this.socket.OPEN) this.socket.send(frame);
  }
}

function parse(frame: string): unknown {
  try {
    return JSON.parse(frame);
  } catch {
    return null;
  }
}
