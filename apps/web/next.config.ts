import path from "node:path";
import type { NextConfig } from "next";
import { loadSharedEnv } from "./lib/shared-env";

const REPO_ROOT = path.join(import.meta.dirname, "../..");
loadSharedEnv(path.join(REPO_ROOT, ".env"));

const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=()" },
];

const config: NextConfig = {
  transpilePackages: ["@pickup/core"],
  turbopack: { root: REPO_ROOT },
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: SECURITY_HEADERS }],
};

export default config;
