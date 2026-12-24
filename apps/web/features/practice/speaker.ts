import { playSound, speakInBrowser, type Playing, type Sentence } from "./voices";

/** Speaks the agent's sentences in order. */
export class Speaker {
  private queue: Sentence[] = [];
  private playing: Playing | null = null;
  private spoken: string[] = [];
  private startedAt: number | null = null;
  /** Goes up whenever everything is stopped, so a sentence still loading knows not to start. */
  private round = 0;
  private context: AudioContext | null = null;
  enabled = true;

  constructor(private readonly onChange: (speaking: boolean) => void) {}

  /** Browsers only let sound start from a click, so this is called from one. */
  unlock(): void {
    this.context ??= new AudioContext();
    // It fails when the call ends before the sound has started. Then there's nothing left to play.
    this.context.resume().catch(() => undefined);
  }

  say(sentence: Sentence): void {
    if (!this.enabled) return;
    this.queue.push(sentence);
    if (this.queue.length === 1 && this.startedAt === null) void this.run();
  }

  /** Stops at once. Returns what the caller had heard, or null if nothing was being said. */
  interrupt(): { heard: string; ms: number } | null {
    if (this.startedAt === null) return null;
    const cut = { heard: [...this.spoken, this.playing?.heard()].filter(Boolean).join(" "), ms: Date.now() - this.startedAt };
    this.stop();
    return cut;
  }

  stop(): void {
    this.round += 1;
    this.queue = [];
    this.playing?.stop();
    this.settle();
  }

  close(): void {
    this.stop();
    if (this.context && this.context.state !== "closed") void this.context.close();
    this.context = null;
  }

  private settle(): void {
    this.playing = null;
    this.spoken = [];
    this.startedAt = null;
    this.onChange(false);
  }

  private async run(): Promise<void> {
    const { round } = this;
    this.startedAt = Date.now();
    this.onChange(true);
    for (let next = this.queue.shift(); next; next = this.queue.shift()) {
      const sound = await this.load(next);
      if (round !== this.round) return;
      this.playing = sound && this.context ? playSound(this.context, sound, next.text) : speakInBrowser(next);
      await this.playing.done;
      if (round !== this.round) return;
      this.spoken.push(next.text);
    }
    this.settle();
  }

  private async load({ sound }: Sentence): Promise<AudioBuffer | null> {
    const bytes = await sound;
    if (!bytes || bytes.byteLength === 0 || !this.context) return null;
    // Sound the browser can't read is no reason to say nothing: its own voice takes over.
    return this.context.decodeAudioData(bytes).catch(() => null);
  }
}
