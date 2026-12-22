import type { FastifyInstance } from "fastify";
import { ScriptBrain } from "../src/brain/script/script-brain.js";
import { buildApp, type AppDeps } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { DailyLimits } from "../src/limits/daily.js";
import { MemoryStore } from "../src/store/memory.js";
import { seedDemo } from "../src/store/seed.js";
import type { OutgoingCall, Phone } from "../src/twilio/phone.js";
import { OWNER } from "./helpers.js";

export const PUBLIC_URL = "https://voice.example.test";
export const API_TOKEN = "a-long-random-test-token";
export const AUTH_TOKEN = "twilio-auth-token-for-tests";
export const VISITOR_IP = "203.0.113.7";
export const DEMO_NUMBER = "+15125550100";

export const TWILIO_ENV = {
  VOICE_PUBLIC_URL: PUBLIC_URL,
  INTERNAL_API_TOKEN: API_TOKEN,
  TWILIO_ACCOUNT_SID: "AC00000000000000000000000000000000",
  TWILIO_AUTH_TOKEN: AUTH_TOKEN,
  TWILIO_DEMO_NUMBER: DEMO_NUMBER,
  CALL_ME_ENABLED: "true",
  TWILIO_API_KEY_SID: "SK00000000000000000000000000000000",
  TWILIO_API_KEY_SECRET: "secret-for-tests",
  TWILIO_TWIML_APP_SID: "AP00000000000000000000000000000000",
};

/** Records the calls we would have placed. No test ever reaches Twilio. */
export class FakePhone implements Phone {
  readonly placed: OutgoingCall[] = [];
  failsWith: Error | null = null;

  async call(details: OutgoingCall) {
    if (this.failsWith) throw this.failsWith;
    this.placed.push(details);
  }
}

export interface TestApp {
  app: FastifyInstance;
  store: MemoryStore;
  phone: FakePhone;
  api(method: "GET" | "POST" | "PUT", url: string, payload?: object, owner?: string, ip?: string | null): Promise<{ status: number; body: any }>;
}

export async function testApp(env: Record<string, string> = {}, change: Partial<AppDeps> = {}): Promise<TestApp> {
  const config = loadConfig(env);
  const store = new MemoryStore();
  await seedDemo(store, config.twilio?.demoNumber ?? null);
  const backup = new ScriptBrain();
  const phone = new FakePhone();
  const limits = new DailyLimits(store, config.caps);
  const app = await buildApp({ config, store, brain: backup, backup, limits, phone, speakingMs: () => 0, ...change });
  // Route checks such as signatures are only attached once the app is ready; listen() does this for real.
  await app.ready();
  return {
    app, store, phone,
    async api(method, url, payload, owner = OWNER, ip = VISITOR_IP) {
      const from = ip === null ? {} : { "x-visitor-ip": ip };
      const headers = { authorization: `Bearer ${config.apiToken}`, "x-owner-id": owner, host: "127.0.0.1:8787", ...from };
      const response = await app.inject({ method, url, headers, ...(payload ? { payload } : {}) });
      return { status: response.statusCode, body: response.body ? response.json() : null };
    },
  };
}
