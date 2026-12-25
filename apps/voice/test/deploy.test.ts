import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";
import { API_TOKEN, PUBLIC_URL } from "./app-helpers.js";

const deployed = (name: string) => readFile(new URL(`../deploy/${name}`, import.meta.url), "utf8");

describe("the server's own files", () => {
  it("keep the voice server behind Caddy, on the same machine", async () => {
    const settings = Object.fromEntries((await deployed("limits.env")).split("\n").filter((line) => /^\w+=/.test(line)).map((line) => line.split("=")));
    const config = loadConfig({ ...settings, VOICE_PUBLIC_URL: PUBLIC_URL, INTERNAL_API_TOKEN: API_TOKEN });
    expect(config).toMatchObject({ listenHost: "127.0.0.1", port: 8787, callMe: false, clientIpHeader: "x-real-ip" });
    expect(await deployed("Caddyfile")).toContain(`reverse_proxy ${config.listenHost}:${config.port}`);
  });

  it("are set aside before anything but root can change them", async () => {
    const lines = (await deployed("install.sh")).split("\n");
    const at = (start: string) => lines.findIndex((line) => line.startsWith(start));
    expect(at("cp next/apps/voice/deploy/")).toBeGreaterThan(-1);
    expect(at("cp next/apps/voice/deploy/")).toBeLessThan(at("chown -R pickup:pickup next"));
    expect(lines.filter((line) => line.startsWith("install ")).every((line) => line.includes('"$deploy"/'))).toBe(true);
  });
});

describe("the address to listen on", () => {
  it("is this machine only, until there's a public address", () => {
    expect(loadConfig({}).listenHost).toBe("127.0.0.1");
    expect(loadConfig({ VOICE_PUBLIC_URL: PUBLIC_URL, INTERNAL_API_TOKEN: API_TOKEN }).listenHost).toBe("0.0.0.0");
  });
});
