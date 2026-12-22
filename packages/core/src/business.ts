import { z } from "zod";
import { LanguageCode } from "./languages.ts";

export const COUNTRIES = ["IN", "US", "GB", "MX", "ES", "OTHER"] as const;
export const Country = z.enum(COUNTRIES);
export type Country = z.infer<typeof Country>;

export const Service = z.object({
  name: z.string().trim().min(1).max(80),
  /** Only a price the owner stated. Null means the owner confirms it. */
  price: z.number().nonnegative().max(10_000_000).nullable(),
  /** What the price covers, such as "per visit". */
  priceNote: z.string().trim().max(60).default(""),
});
export type Service = z.infer<typeof Service>;

export const BusinessProfile = z.object({
  name: z.string().trim().min(1).max(80),
  ownerName: z.string().trim().min(1).max(60),
  trade: z.string().trim().min(1).max(80),
  area: z.string().trim().max(120).default(""),
  country: Country,
  timezone: z.string().trim().min(1).max(60),
  currency: z.string().trim().length(3).toUpperCase(),
  services: z.array(Service).max(20),
  hours: z.string().trim().max(160).default(""),
  /** What the agent asks each caller, in order. */
  questions: z.array(z.string().trim().min(1).max(160)).max(8),
  /** Other facts the agent may repeat. */
  notes: z.array(z.string().trim().min(1).max(200)).max(12).default([]),
  /** Languages the line answers in. The first one opens the call. */
  languages: z.array(LanguageCode).min(1).max(3),
  /** Language the owner reads summaries in. */
  ownerLanguage: LanguageCode,
  voice: z.string().trim().min(1).max(40).default("warm"),
});
export type BusinessProfile = z.infer<typeof BusinessProfile>;

export const Business = z.object({
  id: z.string(),
  ownerId: z.string(),
  profile: BusinessProfile,
  phoneNumber: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Business = z.infer<typeof Business>;

const EMERGENCY_NUMBERS: Record<Country, string> = {
  IN: "112",
  US: "911",
  GB: "999",
  MX: "911",
  ES: "112",
  OTHER: "112",
};

export function emergencyNumber(country: Country): string {
  return EMERGENCY_NUMBERS[country];
}

export function formatPrice(amount: number, currency: string, locale = "en-IN"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}
