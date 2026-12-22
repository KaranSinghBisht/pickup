import { createHash } from "node:crypto";
import type { CallRecord } from "@pickup/core";
import type { Config } from "../config.js";
import { AppError } from "../errors.js";
import { today, type Store } from "../store/store.js";

/** Time after which a call that was let in but never settled stops holding room. */
const GRACE_SECONDS = 120;
/** The rest of the day's minutes and model money is kept for people on the phone. */
const SHARE_FOR_OTHERS = 2 / 3;
/** People who hide their number are counted together, or hiding it would be a way past the limit. */
const HIDDEN_NUMBER = "hidden";

/** Who starts a call: someone ringing us, us ringing someone, or a visitor in their browser. */
export type CallSource = "incoming" | "outgoing" | "browser";
/** What a request to the model is for. Anyone on the website can cause all but the phone calls. */
export type SpendingFor = CallRecord["channel"] | "draft";

const hashCaller = (number: string) => createHash("sha256").update(number).digest("hex").slice(0, 24);

/** Permission to make one call, holding its longest possible length against today's minutes. */
export interface Admission {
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
    const admission = this.hold(source, (await this.store.usage(this.day())).callSeconds);
    // Browser calls have no number. Each visitor has hourly limits instead.
    if (source === "browser") return admission;
    const key = hashCaller(number ?? HIDDEN_NUMBER);
    // Counted first and checked after, so calls arriving together can't all pass.
    const { callers } = await this.store.addUsage(this.day(), { caller: key });
    if ((callers[key] ?? 0) > this.caps.callsPerCaller) {
      this.held.delete(admission);
      throw new AppError("caller_limit", 429, "That number has reached today's call limit. Please try again tomorrow.");
    }
    return admission;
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
    const share = source === "incoming" ? 1 : SHARE_FOR_OTHERS;
    const left = this.caps.minutesPerDay * 60 * share - usedSeconds - this.secondsHeld();
    if (left <= 0) throw new AppError("daily_limit", 429, "The line has reached today's call limit. Please try again tomorrow.");
    const seconds = Math.min(this.caps.callSeconds, Math.ceil(left));
    const admission = { seconds, expiresAt: this.now().getTime() + (seconds + GRACE_SECONDS) * 1000 };
    this.held.add(admission);
    return admission;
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
