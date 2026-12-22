import { BusinessProfile, type Business, type CallRecord } from "@pickup/core";
import type { Brain, ReplyEvent, ReplyRequest } from "../src/brain/brain.js";
import { ScriptBrain } from "../src/brain/script/script-brain.js";
import { Calls, type StartCall } from "../src/call/calls.js";
import type { CallEvent } from "../src/call/messages.js";
import type { CallSession } from "../src/call/session.js";
import { loadConfig, type Config } from "../src/config.js";
import { DailyLimits } from "../src/limits/daily.js";
import { MemoryStore } from "../src/store/memory.js";

export const OWNER = "11111111-1111-4111-8111-111111111111";
export const STRANGER = "22222222-2222-4222-8222-222222222222";
export const silentLog = { info: () => undefined, warn: () => undefined, error: () => undefined };

export function profile(change: Partial<BusinessProfile> = {}): BusinessProfile {
  return BusinessProfile.parse({
    name: "Asha Carpentry",
    ownerName: "Asha",
    trade: "Carpenter",
    area: "Pune",
    country: "IN",
    timezone: "Asia/Kolkata",
    currency: "INR",
    services: [{ name: "Visit", price: 300, priceNote: "per visit" }],
    hours: "9 AM to 6 PM",
    questions: ["What needs fixing?"],
    languages: ["en", "hi", "es"],
    ownerLanguage: "en",
    ...change,
  });
}

export function business(change: Partial<Business> = {}): Business {
  const at = "2026-12-22T00:00:00.000Z";
  return { id: "asha", ownerId: OWNER, profile: profile(), phoneNumber: null, createdAt: at, updatedAt: at, ...change };
}

type Reply = string | Error | ((request: ReplyRequest) => AsyncIterable<ReplyEvent>);

/** Stands in for Claude: says exactly what a test tells it to, one reply per caller turn. */
export class FakeModel extends ScriptBrain {
  override readonly kind = "claude" as unknown as "script";
  readonly requests: ReplyRequest[] = [];

  constructor(private readonly replies: Reply[]) {
    super();
  }

  override async *reply(request: ReplyRequest): AsyncIterable<ReplyEvent> {
    this.requests.push(request);
    const next = this.replies.shift() ?? "Okay.";
    if (next instanceof Error) throw next;
    if (typeof next === "function") return yield* next(request);
    // Split oddly, the way a model's stream does.
    for (const token of next.match(/.{1,7}/gsu) ?? []) yield { type: "text", token };
  }
}

export interface Line {
  session: CallSession;
  events: CallEvent[];
  store: MemoryStore;
  calls: Calls;
  limits: DailyLimits;
  config: Config;
  say(words: string, lang?: string): Promise<void>;
  spoken(): string;
  record(): Promise<CallRecord>;
}

interface LineOptions {
  brain?: Brain;
  backup?: Brain;
  business?: Business;
  env?: Record<string, string>;
  start?: Partial<StartCall>;
  store?: MemoryStore;
  speakingMs?: (text: string) => number;
}

/** Starts one call against an in-memory store and returns handles to play the caller. */
export async function startLine(options: LineOptions = {}): Promise<Line> {
  const store = options.store ?? new MemoryStore();
  const config = loadConfig(options.env ?? {});
  const limits = new DailyLimits(store, config.caps);
  const backup = options.backup ?? new ScriptBrain();
  const speakingMs = options.speakingMs ?? (() => 0);
  const calls = new Calls({ config, store, brain: options.brain ?? backup, backup, limits, log: silentLog, speakingMs });
  const owner = options.business ?? business();
  await store.saveBusiness(owner);
  const events: CallEvent[] = [];
  const wire = { send: (event: CallEvent) => void events.push(event) };
  const session = await calls.start({ business: owner, channel: "practice", wire, admission: null, ...options.start });
  return {
    session, events, store, calls, limits, config,
    say: (words, lang) => session.receive({ type: "prompt", voicePrompt: words, lang, last: true }),
    spoken: () => events.map((event) => (event.type === "text" ? event.token : "")).join(""),
    record: async () => {
      const call = await store.getCall(session.call.id);
      if (!call) throw new Error("The call was not saved");
      return call;
    },
  };
}

export const waitFor = async (check: () => boolean | Promise<boolean>, ms = 2_000): Promise<void> => {
  const until = Date.now() + ms;
  while (!(await check())) {
    if (Date.now() > until) throw new Error("Timed out waiting");
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
};
