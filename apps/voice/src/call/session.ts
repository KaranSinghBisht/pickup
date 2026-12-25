import {
  asksPrice,
  detectEmergencies,
  emergencyNumber,
  isAbusive,
  openingLines,
  PHRASES,
  ReplyGate,
  toLanguageCode,
  type BusinessProfile,
  type CallRecord,
  type EmergencyKind,
  type LanguageCode,
  type RuleFiring,
  type Turn,
} from "@pickup/core";
import type { Brain, ReplyRequest } from "../brain/brain.js";
import { describeError } from "../errors.js";
import type { CallbackFlow } from "./callback-flow.js";
import { spokenTime, type CallbackOpening } from "./callback-lines.js";
import { chooseLanguage } from "./language.js";
import type { InboundMessage, Wire } from "./messages.js";
import { isParting } from "./parting.js";
import { CallTimers } from "./timers.js";
import { Transcript } from "./transcript.js";
import { Utterance } from "./utterance.js";

export interface Log {
  info(details: object, message: string): void;
  warn(details: object, message: string): void;
  error(details: object, message: string): void;
}

export interface SessionOptions {
  call: CallRecord;
  profile: BusinessProfile;
  brain: Brain;
  /** Carries on when the brain fails or runs out of budget. */
  backup: Brain;
  wire: Wire;
  log: Log;
  maxSeconds: number;
  silenceMs: number;
  speakingMs(text: string): number;
  save(call: CallRecord): Promise<void>;
  onEnded(call: CallRecord): Promise<void>;
  callback: { flow: CallbackFlow; opening: CallbackOpening } | null;
  now?: () => Date;
}

/** Replies cut off before a word came may still be paid for, and nobody hears them. */
const MOST_UNHEARD_REPLIES = 20;

/** The answer can come a turn late: "How much?" "What size is it?" "40 gallons." "Then 900." */
const PRICE_STAYS_ASKED = 2;

type Ending = "completed" | "caller_hung_up" | "abuse" | "time_limit" | "caller_silent" | "connection_error";

/** One live call. It speaks Conversation Relay's messages and doesn't care what carries them. */
export class CallSession {
  private readonly transcript: Transcript;
  private readonly timers = new CallTimers();
  private readonly now: () => Date;
  private brain: Brain;
  private lang: LanguageCode;
  private lastTag: LanguageCode | null = null;
  private replying: AbortController | null = null;
  private unheardReplies = 0;
  private speaking: Utterance | null = null;
  private queue: Promise<void> = Promise.resolve();
  private readonly dangersHandled = new Set<EmergencyKind>();
  private warned = false;
  private askedIfThere = false;
  private saidGoodbye = false;
  /** Set once we've said a goodbye the caller can't talk us out of. */
  private closing = false;
  private ended: Promise<void> | null = null;

  constructor(private readonly options: SessionOptions) {
    this.now = options.now ?? (() => new Date());
    this.brain = options.brain;
    this.transcript = new Transcript(options.call.transcript, this.now);
    this.lang = options.call.callerLanguage ?? options.profile.languages[0] ?? "en";
  }

  get call(): CallRecord {
    return this.options.call;
  }

  start(): void {
    const { callback, profile, maxSeconds } = this.options;
    const lines = callback
      ? [callback.opening.hello, callback.opening.plan].map((text) => ({ text, lang: this.lang }))
      : openingLines(profile);
    for (const line of lines) this.sayFixed(line.text, { lang: line.lang });
    this.timers.set("limit", maxSeconds * 1000, () => this.reachLimit(`The call reached its limit of ${maxSeconds} seconds`));
    this.waitForCaller(lines.map((line) => line.text).join(" "));
  }

  /** Handles one message. The returned promise settles when its reply has been sent. */
  receive(message: InboundMessage): Promise<void> {
    if (this.ended || this.closing) return Promise.resolve();
    if (message.type === "interrupt") this.interrupt(message.utteranceUntilInterrupt);
    if (message.type === "error") this.options.log.warn({ callId: this.call.id }, "Conversation Relay reported an error");
    if (message.type !== "prompt") return Promise.resolve();
    this.timers.clear("silence");
    const words = message.voicePrompt.trim();
    if (!message.last || !words) {
      this.waitForCaller("");
      return Promise.resolve();
    }
    return this.enqueue(words, message.lang);
  }

  /** The line dropped or the caller hung up. Resolves when the call has been written up. */
  close(reason: Ending = "caller_hung_up"): Promise<void> {
    this.ended ??= this.finish(reason);
    return this.ended;
  }

  private enqueue(words: string, tag: string | undefined): Promise<void> {
    const receivedAt = performance.now();
    this.timers.clear("ending");
    this.stopTalking();
    this.queue = this.queue
      .then(() => this.takeTurn(words, tag, receivedAt))
      .catch((error: unknown) => {
        this.options.log.error({ callId: this.call.id, problem: describeError(error) }, "A turn failed");
        if (!this.ended) this.sayAndMaybeEnd(PHRASES[this.lang].farewell(this.options.profile.ownerName), true);
      });
    return this.queue;
  }

  private async takeTurn(words: string, tag: string | undefined, receivedAt: number): Promise<void> {
    if (this.closing) return;
    this.askedIfThere = false;
    this.followLanguage(words, toLanguageCode(tag));
    this.transcript.add("caller", words, this.lang, "caller");
    if (this.saidGoodbye && isParting(words)) return this.endAfter("", "completed", false);
    this.saidGoodbye = false;
    if (this.handleDanger(words) || this.handleAbuse(words)) return this.save();
    if (this.transcript.isFull) return this.reachLimit("The call holds more words than we allow");
    const { callback } = this.options;
    const step = callback ? await callback.flow.next(words, this.lang) : "reply";
    if (this.ended || this.closing) return;
    if (step === "reply") await this.reply(receivedAt);
    else this.sayAndMaybeEnd(step.say, step.ends);
    await this.save();
  }

  private followLanguage(text: string, tag: LanguageCode | null): void {
    const next = chooseLanguage({
      text,
      tag,
      previousTag: this.lastTag,
      current: this.lang,
      allowed: this.options.profile.languages,
      isFirstTurn: !this.transcript.callerSpoke,
      isPractice: this.call.channel === "practice",
    });
    this.lastTag = tag;
    const changed = next !== this.lang;
    this.lang = next;
    this.call.callerLanguage = next;
    if (changed) this.options.wire.send({ type: "language", language: next });
  }

  private handleDanger(words: string): boolean {
    const danger = detectEmergencies(words).find((each) => !this.dangersHandled.has(each));
    if (!danger) return false;
    this.dangersHandled.add(danger);
    this.call.emergency ??= danger;
    const { profile } = this.options;
    const phrases = PHRASES[this.lang];
    const spoken = `${phrases.emergency[danger](emergencyNumber(profile.country))} ${phrases.emergencyFollowUp(profile.ownerName)}`;
    this.fire("emergency", words, spoken, `The caller described danger: ${danger}`);
    this.sayFixed(spoken, { source: "rule", interruptible: false });
    this.waitForCaller(spoken);
    return true;
  }

  private handleAbuse(words: string): boolean {
    if (!isAbusive(words)) return false;
    const phrases = PHRASES[this.lang];
    const spoken = this.warned ? phrases.abuseEnd : phrases.abuseWarning;
    this.fire("abuse", words, spoken, this.warned ? "Second abusive message" : "First abusive message");
    this.sayFixed(spoken, { source: "rule", interruptible: !this.warned });
    if (this.warned) this.endAfter(spoken, "abuse", true);
    else this.waitForCaller(spoken);
    this.warned = true;
    return true;
  }

  private async reply(receivedAt: number): Promise<void> {
    const controller = new AbortController();
    this.replying = controller;
    const onFirstWords = () => this.call.replyMs.push(Math.round(performance.now() - receivedAt));
    try {
      await this.speakReply(controller.signal, onFirstWords);
    } catch (error) {
      if (controller.signal.aborted) return;
      this.switchToBackup(error);
      await this.speakReply(controller.signal, this.call.replyMs.length === 0 ? onFirstWords : () => undefined);
    }
  }

  private async speakReply(signal: AbortSignal, onFirstWords: () => void): Promise<void> {
    const isTooMany = this.unheardReplies >= MOST_UNHEARD_REPLIES && this.brain !== this.options.backup;
    if (isTooMany) this.switchToBackup(new Error("The caller cut off too many replies"));
    const utterance = this.newUtterance(onFirstWords);
    let wantsToEnd = false;
    try {
      for await (const event of this.brain.reply(this.replyRequest(signal))) {
        if (signal.aborted) return;
        if (event.type === "text") utterance.push(event.token);
        else wantsToEnd = true;
      }
    } finally {
      if (signal.aborted) utterance.cancel();
      else utterance.finish();
      if (signal.aborted && !utterance.text) this.unheardReplies += 1;
    }
    if (signal.aborted) return;
    if (wantsToEnd && !utterance.text) return this.sayAndMaybeEnd(PHRASES[this.lang].farewell(this.options.profile.ownerName), true);
    if (wantsToEnd) this.endAfter(utterance.text, "completed", false);
    else this.waitForCaller(utterance.text);
  }

  private replyRequest(signal: AbortSignal): ReplyRequest {
    const { call, profile, callback } = this.options;
    // A copy, because the reply being spoken is added to the transcript as it goes.
    const history = [...this.transcript.turns];
    // A practice call rehearses a phone call, where the number would show.
    const knowsNumber = call.channel === "practice" || call.callerNumber !== null;
    return { profile, history, lang: this.lang, channel: call.channel, knowsNumber, callback: callback?.flow.plan ?? null, signal };
  }

  /** The time the owner chose, in the language being spoken now. */
  private ownersTime(): string | null {
    const plan = this.options.callback?.flow.plan;
    if (!plan?.when) return null;
    return spokenTime(plan.when, this.lang, this.options.profile.timezone, this.now());
  }

  private newUtterance(onFirstWords: () => void): Utterance {
    const { profile, wire } = this.options;
    const ownersTime = this.ownersTime();
    // Only a job they took means a visit. Otherwise the time is for a phone call.
    const plannedVisit = this.options.callback?.flow.plan.decision === "accept" ? ownersTime : null;
    const priceWasAsked = this.transcript.lastFromCaller(PRICE_STAYS_ASKED).some(asksPrice);
    const gate = new ReplyGate({ profile, lang: this.lang, plannedVisit, ownersTime, priceWasAsked, now: this.now });
    this.speaking = new Utterance({
      wire,
      transcript: this.transcript,
      gate,
      lang: this.lang,
      source: this.brain.kind === "claude" ? "model" : "script",
      onRule: (firing) => this.recordRule(firing),
      onFirstWords,
    });
    return this.speaking;
  }

  private switchToBackup(error: unknown): void {
    const { backup, wire, log } = this.options;
    if (this.brain === backup) throw error;
    log.warn({ callId: this.call.id, problem: describeError(error) }, "The model failed, so the script takes over this call");
    this.brain = backup;
    if (!this.transcript.turns.some((turn) => turn.source === "model")) this.call.brain = backup.kind;
    wire.send({ type: "problem", message: "The AI model didn't answer, so the backup script is finishing this call." });
  }

  private interrupt(heard: string): void {
    this.timers.clear("ending");
    this.stopTalking();
    this.transcript.cutTo(heard);
    this.options.callback?.flow.interrupted(this.transcript.saidSinceCaller);
    this.waitForCaller("");
  }

  private stopTalking(): void {
    this.replying?.abort();
    this.replying = null;
    this.speaking?.cancel();
    this.speaking = null;
  }

  private sayAndMaybeEnd(text: string, ends: boolean): void {
    this.sayFixed(text);
    if (ends) this.endAfter(text, "completed", false);
    else this.waitForCaller(text);
  }

  private sayFixed(text: string, how: { lang?: LanguageCode; source?: Turn["source"]; interruptible?: boolean } = {}): void {
    const { lang = this.lang, source = "fixed", interruptible = true } = how;
    this.transcript.add("agent", text, lang, source);
    this.options.wire.send({ type: "text", token: text, last: true, lang, interruptible });
  }

  private fire(rule: RuleFiring["rule"], original: string, spoken: string, reason: string): void {
    this.recordRule({ rule, at: this.now().toISOString(), original, spoken, reason });
  }

  private recordRule(firing: RuleFiring): void {
    this.call.rules.push(firing);
    this.options.wire.send({ type: "rule", firing });
  }

  /** Checks on a silent caller once, then says goodbye. */
  private waitForCaller(justSaid: string): void {
    if (this.ended) return;
    const { silenceMs, speakingMs, profile } = this.options;
    const playing = justSaid ? speakingMs(justSaid) : 0;
    this.timers.set("silence", playing + silenceMs, () => {
      const phrases = PHRASES[this.lang];
      const line = this.askedIfThere ? phrases.farewell(profile.ownerName) : phrases.stillThere;
      this.sayFixed(line);
      if (this.askedIfThere) return this.endAfter(line, "caller_silent", false);
      this.askedIfThere = true;
      this.waitForCaller(line);
    });
  }

  private reachLimit(reason: string): void {
    this.stopTalking();
    const spoken = PHRASES[this.lang].timeLimit(this.options.profile.ownerName);
    this.fire("time_limit", "", spoken, reason);
    this.sayFixed(spoken, { source: "rule", interruptible: false });
    this.endAfter(spoken, "time_limit", true);
  }

  /** Hangs up once the goodbye has played. Unless it's final, the caller can still speak up. */
  private endAfter(goodbye: string, reason: Ending, final: boolean): void {
    if (this.ended) return;
    this.closing ||= final;
    this.saidGoodbye = true;
    this.timers.clear("silence");
    this.timers.set("ending", this.options.speakingMs(goodbye), () => void this.close(reason));
  }

  private async finish(reason: Ending): Promise<void> {
    this.timers.clearAll();
    this.stopTalking();
    if (reason !== "caller_hung_up" && reason !== "connection_error") this.options.wire.send({ type: "end" });
    // Someone who says "yes" and hangs up at once still gets their answer recorded.
    await this.queue;
    this.call.endedAt = this.now().toISOString();
    this.call.endReason = reason;
    this.call.status = "summarising";
    await this.saveQuietly();
    try {
      await this.options.onEnded(this.call);
    } catch (error) {
      this.options.log.error({ callId: this.call.id, problem: describeError(error) }, "Finishing the call failed");
    }
  }

  /** Once the call has ended, the write-up owns the record and we must not overwrite it. */
  private async save(): Promise<void> {
    if (!this.ended) await this.saveQuietly();
  }

  /** A full disk is no reason to hang up on somebody, or to stop the server for everybody else. */
  private async saveQuietly(): Promise<void> {
    try {
      await this.options.save(this.call);
    } catch (error) {
      this.options.log.error({ callId: this.call.id, problem: describeError(error) }, "Saving the call failed");
    }
  }
}
