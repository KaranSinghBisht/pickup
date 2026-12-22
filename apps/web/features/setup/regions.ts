import type { Country } from "@pickup/core";

export const REGIONS: Record<Country, { label: string; currency: string; timezone: string }> = {
  US: { label: "United States", currency: "USD", timezone: "America/New_York" },
  IN: { label: "India", currency: "INR", timezone: "Asia/Kolkata" },
  GB: { label: "United Kingdom", currency: "GBP", timezone: "Europe/London" },
  MX: { label: "Mexico", currency: "MXN", timezone: "America/Mexico_City" },
  ES: { label: "Spain", currency: "EUR", timezone: "Europe/Madrid" },
  OTHER: { label: "Somewhere else", currency: "USD", timezone: "UTC" },
};
