import type { Business, CallRecord, Decision } from "@pickup/core";
import type { Brain, CallbackPlan } from "../brain/brain.js";
import { LINES } from "../brain/script/lines.js";
import type { Config } from "../config.js";
import { describeError } from "../errors.js";
import type { Admission, DailyLimits } from "../limits/daily.js";
import type { Store } from "../store/store.js";
import { CallbackFlow } from "./callback-flow.js";
import { callbackOpening } from "./callback-lines.js";
import { claimedBy } from "./decisions.js";
import type { Wire } from "./messages.js";
import { speakingMs } from "./playback.js";
import { newCall, type NewCall } from "./record.js";
import { isSayable } from "./sayable.js";
import { CallSession, type Log, type SessionOptions } from "./session.js";
import { writeUpCallback, writeUpInbound } from "./write-up.js";

const SILENCE_MS = { phone: 20_000, browser: 20_000, practice: 90_000 };

export interface CallsDeps {
  config: Config;
  store: Store;
  brain: Brain;
  backup: Brain;
  limits: DailyLimits;
  log: Log;
  speakingMs?: (text: string) => number;
  now?: () => Date;
}

export type StartCall = Omit<NewCall, "brain" | "now" | "parent"> & {
  wire: Wire;
  /** Room held under the daily cap. Practice calls use no phone minutes, so they have none. */
  admission: Admission | null;
  /** Set when we're phoning back about a call the owner has decided on. */
  parent?: (CallRecord & { decision: Decision }) | null;
};

/** Starts calls, keeps track of live ones, and writes each up when it ends. */
export class Calls {
  private readonly live = new Set<CallSession>();
  private readonly now: () => Date;

  constructor(private readonly deps: CallsDeps) {
    this.now = deps.now ?? (() => new Date());
  }

  async start(input: StartCall): Promise<CallSession> {
    const { store, brain } = this.deps;
    const { wire, admission, parent = null, ...details } = input;
    const call = newCall({ ...details, parent, brain: brain.kind, now: this.now() });
    if (parent) await store.updateCall(parent.id, claimedBy(call.id, call.channel));
    await store.saveCall(call);
    const callback = parent ? this.callbackFor(input.business, parent, call) : null;
    const session = new CallSession(this.optionsFor(call, input.business, wire, admission, callback));
    this.live.add(session);
    session.start();
    return session;
  }

  /** Ends every live call and waits for the write-ups. Used when the server stops. */
  async closeAll(): Promise<void> {
    await Promise.allSettled([...this.live].map((session) => session.close("connection_error")));
  }

  private optionsFor(
    call: CallRecord,
    business: Business,
    wire: Wire,
    admission: Admission | null,
    callback: SessionOptions["callback"],
  ): SessionOptions {
    const { store, brain, backup, log, config } = this.deps;
    return {
      call,
      profile: business.profile,
      brain,
      backup,
      wire,
      log,
      callback,
      maxSeconds: admission?.seconds ?? config.caps.callSeconds,
      silenceMs: SILENCE_MS[call.channel],
      speakingMs: this.deps.speakingMs ?? speakingMs,
      now: this.now,
      save: (record) => store.saveCall(record),
      onEnded: (record) => this.writeUp(record, business, callback?.flow ?? null, admission),
    };
  }

  private callbackFor(business: Business, parent: CallRecord & { decision: Decision }, call: CallRecord) {
    const { profile } = business;
    const lang = call.callerLanguage ?? profile.languages[0] ?? "en";
    const { kind: decision, when } = parent.decision;
    const described = parent.summary?.jobForCaller;
    const job = described && isSayable(described, profile) ? described : LINES[lang].yourRequest;
    const opening = callbackOpening({ profile, lang, decision, when, job, now: this.now() });
    const plan: CallbackPlan = { channel: call.channel, decision, when, spokenPlan: opening.plan, job };
    const flow = new CallbackFlow(plan, profile, async (words, spoken) => {
      try {
        return await this.deps.brain.readCallbackReply(plan, words, spoken);
      } catch (error) {
        this.deps.log.warn({ callId: call.id, problem: describeError(error) }, "The model couldn't read the answer, so the script did");
        return this.deps.backup.readCallbackReply(plan, words, spoken);
      }
    });
    return { flow, opening };
  }

  private async writeUp(
    call: CallRecord,
    business: Business,
    flow: CallbackFlow | null,
    admission: Admission | null,
  ): Promise<void> {
    const { limits, log } = this.deps;
    try {
      if (admission) await limits.settle(admission, secondsOf(call)).catch((error: unknown) => {
        log.error({ callId: call.id, problem: describeError(error) }, "Counting the call's minutes failed");
      });
      const lastWords = call.transcript.findLast((turn) => turn.who === "caller")?.text ?? null;
      if (flow) await writeUpCallback(this.deps, business.profile, call, flow.finalResult(lastWords));
      else await writeUpInbound(this.deps, business.profile, call);
    } catch (error) {
      log.error({ callId: call.id, problem: describeError(error) }, "Writing up the call failed");
      await this.markFailed(call.id);
    } finally {
      for (const session of this.live) if (session.call.id === call.id) this.live.delete(session);
    }
  }

  /** The write-up may have failed because the disk is full, and then this fails too. */
  private async markFailed(callId: string): Promise<void> {
    const { store, log } = this.deps;
    try {
      // A message that was written but couldn't be saved yet is still a message.
      await store.updateCall(callId, (current) => (current.status === "ready" ? current : { ...current, status: "failed" }));
    } catch (error) {
      log.error({ callId, problem: describeError(error) }, "Marking the call as failed didn't work either");
    }
  }
}

function secondsOf(call: CallRecord): number {
  return call.endedAt ? (Date.parse(call.endedAt) - Date.parse(call.startedAt)) / 1000 : 0;
}
