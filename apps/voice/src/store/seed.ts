import { BusinessProfile, DEMO_BUSINESS_ID } from "@pickup/core";
import type { Store } from "./store.js";

export const DEMO_OWNER_ID = "pickup-demo-owner";

const demoProfile = BusinessProfile.parse({
  name: "Brightwater Plumbing",
  ownerName: "Dana",
  trade: "Plumber",
  area: "Austin, Texas",
  country: "US",
  timezone: "America/Chicago",
  currency: "USD",
  services: [
    { name: "Home visit", price: 89, priceNote: "per visit" },
    { name: "Drain cleaning", price: 149, priceNote: "per drain" },
    { name: "Water heater repair", price: null, priceNote: "" },
    { name: "Leak repair", price: null, priceNote: "" },
  ],
  hours: "Monday to Saturday, 8 AM to 6 PM",
  questions: [
    "What's the problem?",
    "Where is the property?",
    "How soon do you need someone?",
    "What's your name?",
    "When is a good time to call you back?",
  ],
  notes: ["Closed on Sundays", "The home visit fee is taken off the bill if you go ahead with the repair"],
  languages: ["en", "es", "hi"],
  ownerLanguage: "en",
  voice: "warm",
});

/** Makes sure the shared demo business exists and carries the demo number. */
export async function seedDemo(store: Store, demoNumber: string | null, now = new Date()): Promise<void> {
  const existing = await store.getBusiness(DEMO_BUSINESS_ID);
  if (existing && existing.phoneNumber === demoNumber) return;
  const at = now.toISOString();
  await store.saveBusiness({
    id: DEMO_BUSINESS_ID,
    ownerId: DEMO_OWNER_ID,
    profile: existing?.profile ?? demoProfile,
    phoneNumber: demoNumber,
    createdAt: existing?.createdAt ?? at,
    updatedAt: at,
  });
}
