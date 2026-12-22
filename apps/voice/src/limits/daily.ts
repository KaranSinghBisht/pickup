import { createHash } from "node:crypto";
import type { Config } from "../config.js";
import { AppError } from "../errors.js";
import { today, type Store } from "../store/store.js";

/** Time after which a call that was let in but never settled stops holding room. */
const GRACE_SECONDS = 120;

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

  constructor(
    private readonly store: Store,
    private readonly caps: Config["caps"],
    private readonly now: () => Date = () => new Date(),
  ) {}

  private day() {
    return today(this.now());
  }

  /** Lets a call in, or explains that today's minutes or this caller's calls are used up. */
  async admitCall(callerNumber: string | null): Promise<Admission> {
    const usage = await this.store.usage(this.day());
    const left = this.caps.minutesPerDay * 60 - usage.callSeconds - this.secondsHeld();
    if (left <= 0) throw new AppError("daily_limit", 429, "The line has reached today's call limit. Please try again tomorrow.");
    const key = callerNumber && hashCaller(callerNumber);
    if (key && (usage.callers[key] ?? 0) >= this.caps.callsPerCaller) {
      throw new AppError("caller_limit", 429, "That number has reached today's call limit. Please try again tomorrow.");
    }
    const seconds = Math.min(this.caps.callSeconds, Math.ceil(left));
    // Held before the next await, so calls arriving together can't share the same minutes.
    const admission = { seconds, expiresAt: this.now().getTime() + (seconds + GRACE_SECONDS) * 1000 };
    this.held.add(admission);
    if (key) await this.store.addUsage(this.day(), { caller: key });
    return admission;
  }

  /** Swaps the time held for the time really used. */
  async settle(admission: Admission, usedSeconds: number): Promise<void> {
    this.held.delete(admission);
    await this.store.addUsage(this.day(), { callSeconds: Math.max(0, usedSeconds) });
  }

  /**
   * Sets aside the most a request can cost, or refuses it. The money is added
   * first and checked after, so requests sent together can't all slip under the
   * cap, and a crash halfway leaves it counted.
   */
  async reserveModel(usd: number): Promise<Spending> {
    const day = this.day();
    const { modelUsd } = await this.store.addUsage(day, { modelUsd: usd });
    if (modelUsd > this.caps.modelUsdPerDay) {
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
