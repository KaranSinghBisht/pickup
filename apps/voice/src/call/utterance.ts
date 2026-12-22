import { SentenceBuffer, type LanguageCode, type ReplyGate, type RuleFiring, type Turn } from "@pickup/core";
import type { Wire } from "./messages.js";
import type { Transcript } from "./transcript.js";

export interface UtteranceOptions {
  wire: Wire;
  transcript: Transcript;
  gate: ReplyGate;
  lang: LanguageCode;
  source: "model" | "script";
  onRule(firing: RuleFiring): void;
  onFirstWords(): void;
}

/** One reply being spoken: every sentence passes the rules before it reaches the caller. */
export class Utterance {
  private readonly buffer = new SentenceBuffer();
  private turn: Turn | null = null;
  private onlyRules = true;
  private closed = false;

  constructor(private readonly options: UtteranceOptions) {}

  get text(): string {
    return this.turn?.text ?? "";
  }

  push(token: string): void {
    if (this.closed) return;
    for (const sentence of this.buffer.push(token)) this.speak(sentence);
  }

  /** Speaks what's left and closes the reply. */
  finish(): void {
    if (this.closed) return;
    for (const sentence of this.buffer.flush()) this.speak(sentence);
    this.close();
  }

  /** The caller cut in: say nothing more, but close the reply so the next one starts clean. */
  cancel(): void {
    if (!this.closed) this.close();
  }

  private close() {
    this.closed = true;
    if (this.turn) this.send("", true);
  }

  private speak(sentence: string) {
    const { gate, onRule, onFirstWords } = this.options;
    const { spoken, firing } = gate.check(sentence);
    if (firing) onRule(firing);
    if (!spoken) return;
    if (!this.turn) onFirstWords();
    this.record(spoken, firing !== null);
    this.send(`${spoken} `, false);
  }

  private record(spoken: string, fromRule: boolean) {
    const { transcript, lang, source } = this.options;
    this.onlyRules &&= fromRule;
    if (this.turn) this.turn.text = `${this.turn.text} ${spoken}`;
    else this.turn = transcript.add("agent", spoken, lang, source);
    this.turn.source = this.onlyRules ? "rule" : source;
  }

  private send(token: string, last: boolean) {
    this.options.wire.send({ type: "text", token, last, lang: this.options.lang, interruptible: true });
  }
}
