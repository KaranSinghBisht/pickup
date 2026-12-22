import type { BusinessProfile } from "@pickup/core";

/** Shown beside the first step, before there is anything of the owner's to preview. */
export const EXAMPLE_PROFILE: BusinessProfile = {
  name: "Dana's Plumbing",
  ownerName: "Dana",
  trade: "Plumber",
  area: "Austin",
  country: "US",
  timezone: "America/Chicago",
  currency: "USD",
  services: [{ name: "Home visit", price: 95, priceNote: "per visit" }],
  hours: "Closed Sundays",
  questions: ["What needs fixing?", "Where are you?", "How urgent is it?"],
  notes: [],
  languages: ["en", "es"],
  ownerLanguage: "en",
  voice: "warm",
};
