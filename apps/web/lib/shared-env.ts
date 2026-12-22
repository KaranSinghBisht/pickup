import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

/** Both apps share one .env at the top of the repo. The web app takes only these from it, never the paid keys. */
const SHARED_NAMES = ["INTERNAL_API_TOKEN", "VOICE_INTERNAL_URL", "VOICE_PUBLIC_URL", "WEB_ORIGIN"] as const;

type Env = Record<string, string | undefined>;

/** Fills in the shared settings from the file's text. Anything already set, such as on Vercel, wins. */
export function applySharedEnv(text: string, env: Env): void {
  const file = parseEnv(text);
  for (const name of SHARED_NAMES) {
    const value = file[name]?.trim();
    if (value && !env[name]) env[name] = value;
  }
}

export function loadSharedEnv(path: string, env: Env = process.env): void {
  if (existsSync(path)) applySharedEnv(readFileSync(path, "utf8"), env);
}
