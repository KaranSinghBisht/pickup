import { expect, it } from "vitest";
import { visitorAddress } from "../lib/visitor-address";

it.each([
  ["Vercel's header", { onVercel: true, isDev: false, forwardedFor: "203.0.113.9" }, "203.0.113.9"],
  ["the first of several", { onVercel: true, isDev: false, forwardedFor: "203.0.113.9, 10.0.0.1" }, "203.0.113.9"],
  ["nothing when Vercel sends none", { onVercel: true, isDev: false, forwardedFor: null }, null],
  ["this machine while developing", { onVercel: false, isDev: true, forwardedFor: "198.51.100.7" }, "127.0.0.1"],
  ["nothing on another host, where it could be made up", { onVercel: false, isDev: false, forwardedFor: "198.51.100.7" }, null],
])("uses %s", (_name, surroundings, expected) => {
  expect(visitorAddress(surroundings)).toBe(expected);
});
