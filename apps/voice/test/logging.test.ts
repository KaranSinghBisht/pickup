import { BusinessProfile } from "@pickup/core";
import { expect, it } from "vitest";
import { z } from "zod";
import { AppError, describeError } from "../src/errors.js";
import { relayTwiml } from "../src/twilio/twiml.js";
import { profile } from "./helpers.js";

it("never quotes a caller's words in a logged error", () => {
  const words = "my card number is 4242";
  const parse = () => JSON.parse(`${words} {`) as unknown;
  const problems = [parse, () => z.literal("x").parse(words), () => { throw Object.assign(new (class ApiError extends Error {})(words), { status: 529 }); }];
  for (const problem of problems) {
    try {
      problem();
      expect.unreachable();
    } catch (error) {
      expect(describeError(error)).not.toContain("card");
    }
  }
  expect(describeError(new AppError("x", 400, "Our own message"))).toContain("Our own message");
});

it("keeps TwiML under Twilio's 4,000 character limit for the biggest profile", () => {
  const services = Array.from({ length: 20 }, (_, index) => ({ name: `${index} ${"लंबा नाम ".repeat(8)}`.slice(0, 80), price: null, priceNote: "" }));
  const big = BusinessProfile.parse({ ...profile(), services, area: "a, ".repeat(40).slice(0, 120) });
  expect(relayTwiml({ publicUrl: "https://voice.example.test", ticket: "a".repeat(48), profile: big }).length).toBeLessThan(4_000);
});
