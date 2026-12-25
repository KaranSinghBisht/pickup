import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

export const DEV_TOKEN = "local-dev-only";
const REPO_ROOT = resolve(fileURLToPath(new URL("../../../", import.meta.url)));

/** `.env` files leave unused names as empty strings; treat those as unset. */
const optional = z
  .string()
  .trim()
  .transform((value) => value || undefined)
  .optional();
const positive = (fallback: number) =>
  z.preprocess((value) => (value === "" ? undefined : value), z.coerce.number().positive().default(fallback));

const Env = z.object({
  ANTHROPIC_API_KEY: optional,
  DEEPGRAM_API_KEY: optional,
  TWILIO_ACCOUNT_SID: optional,
  TWILIO_AUTH_TOKEN: optional,
  TWILIO_API_KEY_SID: optional,
  TWILIO_API_KEY_SECRET: optional,
  TWILIO_TWIML_APP_SID: optional,
  TWILIO_DEMO_NUMBER: optional,
  VOICE_PORT: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().min(0).max(65535).default(8787)),
  VOICE_PUBLIC_URL: optional,
  VOICE_LISTEN_HOST: optional,
  WEB_ORIGIN: optional,
  INTERNAL_API_TOKEN: optional,
  CLIENT_IP_HEADER: optional.pipe(z.string().toLowerCase().regex(/^[a-z][a-z0-9-]*$/, "CLIENT_IP_HEADER must be the name of a header").optional()),
  CAP_MODEL_USD_PER_DAY: positive(3),
  CAP_CALL_MINUTES_PER_DAY: positive(60),
  CAP_CALLS_PER_CALLER_PER_DAY: positive(5),
  CAP_CALL_SECONDS: positive(360),
  CALL_ME_ENABLED: optional,
  CALL_ME_ALLOWED_PREFIXES: optional,
  DATA_DIR: optional,
});

export interface TwilioConfig {
  accountSid: string;
  authToken: string;
  demoNumber: string;
  /** Browser calls need all three; null means browser calls are off. */
  browser: { apiKeySid: string; apiKeySecret: string; appSid: string } | null;
}

export interface Config {
  port: number;
  /** The network address to listen on. Without a public address there is nothing outside this machine to answer. */
  listenHost: string;
  publicUrl: string | null;
  webOrigin: string;
  apiToken: string;
  /** True when no real token is set, so only this machine may call the API. */
  loopbackOnly: boolean;
  /** The header in which the host in front of us puts the visitor's address. Null when there is no such host. */
  clientIpHeader: string | null;
  anthropicApiKey: string | null;
  deepgramApiKey: string | null;
  twilio: TwilioConfig | null;
  dataDir: string;
  /** Off unless switched on: nobody checks that a number belongs to the visitor who types it. */
  callMe: boolean;
  callMePrefixes: string[];
  caps: { modelUsdPerDay: number; minutesPerDay: number; callsPerCaller: number; callSeconds: number };
}

type ParsedEnv = z.infer<typeof Env>;

function twilioConfig(env: ParsedEnv): TwilioConfig | null {
  const { TWILIO_ACCOUNT_SID: accountSid, TWILIO_AUTH_TOKEN: authToken, TWILIO_DEMO_NUMBER: demoNumber } = env;
  if (!accountSid || !authToken || !demoNumber || !env.VOICE_PUBLIC_URL) return null;
  const { TWILIO_API_KEY_SID: apiKeySid, TWILIO_API_KEY_SECRET: apiKeySecret, TWILIO_TWIML_APP_SID: appSid } = env;
  const browser = apiKeySid && apiKeySecret && appSid ? { apiKeySid, apiKeySecret, appSid } : null;
  return { accountSid, authToken, demoNumber, browser };
}

function publicUrl(value: string | undefined): string | null {
  if (!value) return null;
  const url = new URL(value);
  if (url.protocol !== "https:") throw new Error("VOICE_PUBLIC_URL must start with https://");
  return url.origin;
}

export function loadConfig(source: Record<string, string | undefined>): Config {
  const env = Env.parse(source);
  const address = publicUrl(env.VOICE_PUBLIC_URL);
  const hasToken = env.INTERNAL_API_TOKEN !== undefined && env.INTERNAL_API_TOKEN !== DEV_TOKEN;
  if (address && !hasToken) {
    throw new Error("Set INTERNAL_API_TOKEN to a long random string before setting VOICE_PUBLIC_URL.");
  }
  return {
    port: env.VOICE_PORT,
    listenHost: env.VOICE_LISTEN_HOST ?? (address ? "0.0.0.0" : "127.0.0.1"),
    publicUrl: address,
    webOrigin: env.WEB_ORIGIN ?? "http://localhost:3000",
    apiToken: env.INTERNAL_API_TOKEN ?? DEV_TOKEN,
    loopbackOnly: !hasToken,
    clientIpHeader: env.CLIENT_IP_HEADER ?? null,
    anthropicApiKey: env.ANTHROPIC_API_KEY ?? null,
    deepgramApiKey: env.DEEPGRAM_API_KEY ?? null,
    twilio: twilioConfig(env),
    dataDir: env.DATA_DIR ?? resolve(REPO_ROOT, ".data"),
    callMe: env.CALL_ME_ENABLED === "true",
    callMePrefixes: (env.CALL_ME_ALLOWED_PREFIXES ?? "+1,+91").split(",").map((prefix) => prefix.trim()).filter(Boolean),
    caps: {
      modelUsdPerDay: env.CAP_MODEL_USD_PER_DAY,
      minutesPerDay: env.CAP_CALL_MINUTES_PER_DAY,
      callsPerCaller: env.CAP_CALLS_PER_CALLER_PER_DAY,
      callSeconds: env.CAP_CALL_SECONDS,
    },
  };
}
