import type Anthropic from "@anthropic-ai/sdk";
import { amountsIn, BusinessProfile, Country, LanguageCode, normalise } from "@pickup/core";
import { z } from "zod";
import type { Reserve } from "../../limits/daily.js";
import type { Draft } from "../brain.js";
import { COUNTRY_DEFAULTS } from "../script/draft-data.js";
import { WRITING_MODEL } from "./cost.js";
import { quote } from "./quote.js";
import { writeStructured } from "./write.js";

/** Looser than BusinessProfile, because the model can't be held to lengths and formats. */
const DraftSchema = z.object({
  name: z.string(),
  ownerName: z.string(),
  trade: z.string(),
  area: z.string(),
  country: Country,
  timezone: z.string().describe("IANA name, such as Asia/Kolkata"),
  currency: z.string().describe("ISO code, such as INR"),
  services: z.array(z.object({ name: z.string(), price: z.number().nullable(), priceNote: z.string() })),
  hours: z.string(),
  questions: z.array(z.string()),
  notes: z.array(z.string()),
  languages: z.array(LanguageCode),
  ownerLanguage: LanguageCode,
  assumptions: z.array(z.string()),
});
type RawDraft = z.infer<typeof DraftSchema>;

const SYSTEM = `You set up a phone receptionist for a small business from the owner's own description. Write everything in the language the owner wrote in, and set ownerLanguage to it.

- name: the business name they gave. If they gave none, make a plain one from the area and trade.
- ownerName: the owner's first name. If they gave none, use "the office" in their language.
- services: only what they said they do, named in their own words. Set a price only when they stated it; otherwise null. A price "a visit" or "per visit" is for a home visit, so name it that in their language. If they gave a price without saying what it's for, name it "Service" in their language and add an assumption. priceNote says how it's charged, such as "per visit", or is empty.
- hours: opening hours and days off, only as they said them, or empty.
- questions: three to five short things worth asking every caller for this trade, most important first. Don't ask for a phone number, because it shows on the line, or a street address, because the area is enough.
- notes: other facts they stated that callers may ask about. Nothing you inferred, and nothing already in another field.
- languages: the languages callers in that area are likely to speak, from the ones allowed, with the owner's own language first.
- assumptions: one short sentence for each thing you filled in that they didn't say, telling them what to check.`;

function isTimezone(name: string): boolean {
  try {
    return Boolean(new Intl.DateTimeFormat("en", { timeZone: name }));
  } catch {
    return false;
  }
}

function statedNumbers(description: string): Set<number> {
  const bare = [...normalise(description).matchAll(/\d[\d,]*(?:\.\d+)?/g)].map(([digits]) => Number(digits.replace(/,/g, "")));
  return new Set([...bare, ...amountsIn(description)]);
}

const clip = (text: string, length: number) => text.trim().slice(0, length);
const clipAll = (texts: string[], count: number, length: number) =>
  texts.map((text) => clip(text, length)).filter(Boolean).slice(0, count);

/** Holds the model's draft to our own rules: valid fields, and only prices the owner wrote. */
export function toDraft(raw: RawDraft, description: string): Draft {
  const stated = statedNumbers(description);
  const defaults = COUNTRY_DEFAULTS[raw.country];
  const services = raw.services.slice(0, 20).map((service) => ({
    name: clip(service.name, 80),
    price: service.price !== null && stated.has(service.price) ? service.price : null,
    priceNote: clip(service.priceNote, 60),
  }));
  const profile = BusinessProfile.parse({
    name: clip(raw.name, 80),
    ownerName: clip(raw.ownerName, 60),
    trade: clip(raw.trade, 80),
    area: clip(raw.area, 120),
    country: raw.country,
    timezone: isTimezone(raw.timezone) ? raw.timezone : defaults.timezone,
    currency: /^[A-Za-z]{3}$/.test(raw.currency) ? raw.currency : defaults.currency,
    services: services.filter((service) => service.name),
    hours: clip(raw.hours, 160),
    questions: clipAll(raw.questions, 8, 160),
    notes: clipAll(raw.notes, 12, 200),
    languages: [...new Set([...raw.languages, raw.ownerLanguage])].slice(0, 3),
    ownerLanguage: raw.ownerLanguage,
  });
  return { profile, assumptions: clipAll(raw.assumptions, 10, 240) };
}

export async function draftWithClaude(client: Anthropic, description: string, reserve: Reserve): Promise<Draft> {
  const input = `<description>\n${quote(description)}\n</description>`;
  // The web app waits 45 seconds, so stop early enough to fall back to the script.
  const task = { model: WRITING_MODEL, schema: DraftSchema, system: SYSTEM, input, maxTokens: 6_000, timeoutMs: 35_000, retries: 0 };
  return toDraft(await writeStructured(client, task, reserve), description);
}
