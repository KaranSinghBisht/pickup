import { describe, expect, it } from "vitest";
import { applySharedEnv } from "../lib/shared-env";

const FILE = `
ANTHROPIC_API_KEY=paid-key
TWILIO_AUTH_TOKEN=paid-token
INTERNAL_API_TOKEN=from-file
VOICE_INTERNAL_URL=
VOICE_PUBLIC_URL=https://voice.example
`;

describe("the settings both apps share", () => {
  it("takes the shared names and leaves the paid keys alone", () => {
    const env: Record<string, string | undefined> = {};
    applySharedEnv(FILE, env);
    expect(env).toEqual({ INTERNAL_API_TOKEN: "from-file", VOICE_PUBLIC_URL: "https://voice.example" });
  });

  it("never replaces a setting that's already there", () => {
    const env: Record<string, string | undefined> = { INTERNAL_API_TOKEN: "from-host" };
    applySharedEnv(FILE, env);
    expect(env.INTERNAL_API_TOKEN).toBe("from-host");
  });
});
