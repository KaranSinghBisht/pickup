import { describe, expect, it } from "vitest";
import { contentSecurityPolicy } from "../lib/csp";
import { isOurHost, isSameSite } from "../lib/same-site";

describe("same-site check", () => {
  it.each([
    ["our own page", "POST", "https://pickup.test", true],
    ["another site", "POST", "https://evil.test", false],
    ["a sandboxed frame", "POST", "null", false],
    ["a write with no origin", "POST", null, false],
    ["a plain read", "GET", null, true],
    ["a read from another site", "GET", "https://evil.test", false],
  ])("%s", (_name, method, origin, allowed) => {
    expect(isSameSite(method, origin, "pickup.test")).toBe(allowed);
  });
});

describe("the names we answer to", () => {
  const local = { onVercel: false, webOrigin: "https://pickup.test" };
  it.each([
    ["localhost:3000", true],
    ["127.0.0.1:3000", true],
    ["[::1]:3000", true],
    ["pickup.test", true],
    ["evil.example:3000", false],
    ["localhost.evil.example", false],
    [null, false],
  ])("%s", (host, ours) => expect(isOurHost(host, local)).toBe(ours));

  it("leaves it to Vercel there", () => expect(isOurHost("pickup.vercel.app", { onVercel: true, webOrigin: undefined })).toBe(true));
});

describe("content security policy", () => {
  const live = contentSecurityPolicy({ nonce: "abc", voiceUrl: "https://voice.pickup.test/", isDev: false });

  it("runs only scripts with this request's nonce", () => {
    expect(live).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic';");
    expect(live).not.toContain("unsafe-eval");
  });

  it("lets practice calls reach the voice server and nowhere else", () => {
    expect(live).toContain("connect-src 'self' wss://voice.pickup.test;");
    const local = contentSecurityPolicy({ nonce: "abc", voiceUrl: "http://127.0.0.1:8787", isDev: true });
    expect(local).toContain("connect-src 'self' ws://127.0.0.1:8787;");
  });
});
