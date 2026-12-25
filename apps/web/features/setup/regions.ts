import type { Country } from "@pickup/core";

export const REGIONS: Record<Country, { label: string; currency: string; timezone: string }> = {
  US: { label: "United States", currency: "USD", timezone: "America/New_York" },
  IN: { label: "India", currency: "INR", timezone: "Asia/Kolkata" },
  GB: { label: "United Kingdom", currency: "GBP", timezone: "Europe/London" },
  MX: { label: "Mexico", currency: "MXN", timezone: "America/Mexico_City" },
  ES: { label: "Spain", currency: "EUR", timezone: "Europe/Madrid" },
  OTHER: { label: "Somewhere else", currency: "USD", timezone: "UTC" },
};

/** Countries with more than one clock, named the way people there say it. */
const ZONES: Partial<Record<Country, Record<string, string>>> = {
  US: {
    "America/New_York": "Eastern (New York)", "America/Chicago": "Central (Chicago, Austin)", "America/Denver": "Mountain (Denver)",
    "America/Phoenix": "Arizona (Phoenix)", "America/Los_Angeles": "Pacific (Los Angeles)", "America/Anchorage": "Alaska (Anchorage)",
    "Pacific/Honolulu": "Hawaii (Honolulu)",
  },
  MX: {
    "America/Mexico_City": "Centro (Ciudad de México)", "America/Cancun": "Sureste (Cancún)", "America/Hermosillo": "Pacífico (Hermosillo)",
    "America/Tijuana": "Noroeste (Tijuana)",
  },
  ES: { "Europe/Madrid": "Península (Madrid)", "Atlantic/Canary": "Canarias" },
};

export interface ZoneChoice {
  value: string;
  label: string;
}

const cityOf = (zone: string) => zone.split("/").slice(1).join(", ").replaceAll("_", " ") || zone;

/** The clocks to choose from in a country, always with the one in use. */
export function zonesFor(country: Country, current: string): ZoneChoice[] {
  const named = ZONES[country] ?? { [REGIONS[country].timezone]: cityOf(REGIONS[country].timezone) };
  const zones = country === "OTHER"
    ? Intl.supportedValuesOf("timeZone").map((value) => ({ value, label: value.replaceAll("_", " ") }))
    : Object.entries(named).map(([value, label]) => ({ value, label }));
  return zones.some(({ value }) => value === current) ? zones : [{ value: current, label: cityOf(current) }, ...zones];
}
