import { createHash } from "node:crypto";
import type { CallRecord } from "@pickup/core";
import type { Config } from "../config.js";
import { AppError } from "../errors.js";
import { today, type Store } from "../store/store.js";

/** Time after which a call that was let in but never settled stops holding room. */
const GRACE_SECONDS = 120;
/** All a call holds until its line opens, because callers can hang up before that and nobody tells us. */
const CONNECTING_SECONDS = 30;
/** The rest of the day's minutes and model money is kept for people on the phone. */
const SHARE_FOR_OTHERS = 2 / 3;
/** People who hide their number are counted together, or hiding it would be a way past the limit. */
const HIDDEN_NUMBER = "hidden";
/** They're many people, so together they get as many calls as this many numbers. */
const HIDDEN_CALLERS = 10;

/** Who starts a call: someone ringing us, with or without showing their number, us ringing someone, or a visitor in their browser. */
export type CallSource = "incoming" | "hidden" | "outgoing" | "browser";
/** What a request to the model is for. Anyone on the website can cause all but the phone calls. */
export type SpendingFor = CallRecord["channel"] | "draft";

const hashCaller = (number: string) => createHash("sha256").update(number).digest("hex").slice(0, 24);

/** Permission for one call, holding time against today's minutes. */
export interface Admission {
  source: CallSource;
  /** The time held, which is also how long the call may last once its line is open. */
  seconds: number;
  expiresAt: number;
}

/** Money set aside for one request to the model. */
export interface Spending {
  /** Swaps the reservation for the real cost. With null, because we never learnt it, the reservation stands. */
  settle(usd: number | null): Promise<void>;
}
export type Reserve = (usd: number) => Promise<Spending>;

/** The spending caps: call minutes, calls per caller and model dollars, per day. */
export class DailyLimits {
  private readonly held = new Set<Admission>();
  private readonly settled = new WeakSet<Admission>();

  constructor(
    private readonly store: Store,
    private readonly caps: Config["caps"],
    private readonly now: () => Date = () => new Date(),
  ) {}

  private day() {
    return today(this.now());
  }

  /** Lets a call in, or explains that today's minutes or this number's calls are used up. */
  async admitCall(source: CallSource, number: string | null): Promise<Admission> {
    // Nobody can tell hidden callers apart, so one of them could use up the day. Together they leave minutes for the rest.
    const kind = source === "incoming" && number === null ? "hidden" : source;
    const admission = this.hold(kind, (await this.store.usage(this.day())).callSeconds);
    // Browser calls have no number. Each visitor has hourly limits instead.
    if (source === "browser") return admission;
    // Our calls to a number are counted apart, so missed call backs never stop a customer ringing in.
    const key = hashCaller(source === "outgoing" ? `to ${number}` : (number ?? HIDDEN_NUMBER));
    const most = number === null ? this.caps.callsPerCaller * HIDDEN_CALLERS : this.caps.callsPerCaller;
    // Counted first and checked after, so calls arriving together can't all pass.
    const { callers } = await this.store.addUsage(this.day(), { caller: key });
    if ((callers[key] ?? 0) > most) {
      this.held.delete(admission);
      throw new AppError("caller_limit", 429, "That number has reached today's call limit. Please try again tomorrow.");
    }
    return admission;
  }

  /** The line is open, so the call takes its full length, or what's left of the day. Never less than it held. */
  async connect(admission: Admission): Promise<void> {
    if (admission.source === "outgoing") return;
    const { callSeconds } = await this.store.usage(this.day());
    this.held.delete(admission);
    const left = Math.ceil(this.secondsLeft(admission.source, callSeconds));
    admission.seconds = Math.max(admission.seconds, Math.min(this.caps.callSeconds, left));
    admission.expiresAt = this.now().getTime() + (admission.seconds + GRACE_SECONDS) * 1000;
    this.held.add(admission);
  }

  /** Swaps the time held for the time really used. Only the first report of a call's end counts. */
  async settle(admission: Admission, usedSeconds: number): Promise<void> {
    if (this.settled.has(admission)) return;
    this.settled.add(admission);
    await this.store.addUsage(this.day(), { callSeconds: Math.max(0, usedSeconds) });
    this.held.delete(admission);
  }

  /** Takes room for one call in a single step, so calls arriving together can't share the same minutes. */
  private hold(source: CallSource, usedSeconds: number): Admission {
    const left = this.secondsLeft(source, usedSeconds);
    if (left <= 0) throw new AppError("daily_limit", 429, "The line has reached today's call limit. Please try again tomorrow.");
    // Calls we place tell us when they end, answered or not, so they can hold their full length from the start.
    const isPlaced = source === "outgoing";
    const seconds = Math.min(this.caps.callSeconds, Math.ceil(left), isPlaced ? Infinity : CONNECTING_SECONDS);
    const heldFor = isPlaced ? seconds + GRACE_SECONDS : CONNECTING_SECONDS;
    const admission = { source, seconds, expiresAt: this.now().getTime() + heldFor * 1000 };
    this.held.add(admission);
    return admission;
  }

  private secondsLeft(source: CallSource, usedSeconds: number): number {
    const share = source === "incoming" ? 1 : SHARE_FOR_OTHERS;
    return this.caps.minutesPerDay * 60 * share - usedSeconds - this.secondsHeld();
  }

  /**
   * Sets aside the most a request can cost, or refuses it. The money is added
   * first and checked after, so requests sent together can't all slip under the
   * cap, and a crash halfway leaves it counted.
   */
  async reserveModel(usd: number, purpose: SpendingFor): Promise<Spending> {
    const day = this.day();
    const share = purpose === "phone" ? 1 : SHARE_FOR_OTHERS;
    const { modelUsd } = await this.store.addUsage(day, { modelUsd: usd });
    if (modelUsd > this.caps.modelUsdPerDay * share) {
      await this.store.addUsage(day, { modelUsd: -usd });
      throw new Error("Today's model budget is used up");
    }
    let isOpen = true;
    return {
      settle: async (actual) => {
        const isKnown = actual !== null && Number.isFinite(actual);
        if (isOpen && isKnown) await this.store.addUsage(day, { modelUsd: actual - usd });
        isOpen = false;
      },
    };
  }

  private secondsHeld(): number {
    const now = this.now().getTime();
    for (const admission of this.held) if (admission.expiresAt <= now) this.held.delete(admission);
    return [...this.held].reduce((total, admission) => total + admission.seconds, 0);
  }
}
