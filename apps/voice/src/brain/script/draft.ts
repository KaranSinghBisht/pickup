import { BusinessProfile, normalise, wholeWords, type Country, type LanguageCode } from "@pickup/core";
import { detectByText } from "../../call/language.js";
import type { Draft } from "../brain.js";
import { COUNTRY_DEFAULTS, DRAFT_LINES, GENERIC_TRADE, PLACES, TRADES, type Place, type Trade } from "./draft-data.js";
import { statedPrices } from "./draft-prices.js";

const NAME = "[\\p{Lu}\\p{Lo}][\\p{L}\\p{M}'&.-]*";
const BUSINESS_NAME = new RegExp(
  `(?:called|named|(?:shop|business|company|salon|clinic) is|se llama|llamad[oa]|दुकान का नाम|बिज़नेस का नाम)\\s+["“]?((?:${NAME})(?:\\s+(?:${NAME}|&|and|y|de))*)`,
  "u",
);
const OWNER_NAMES = [
  new RegExp(`(?:\\b[Ii]'m|\\bI am|[Mm]y name is|[Tt]his is)\\s+(\\p{Lu}\\p{Ll}+)`, "u"),
  new RegExp(`(?:[Mm]e llamo|[Ss]oy|[Mm]i nombre es)\\s+(\\p{Lu}\\p{Ll}+)`, "u"),
  /मेरा नाम\s+([\p{L}\p{M}]+)/u,
  /मैं\s+([\p{L}\p{M}]+)\s+(?:हूँ|हूं)/u,
];
const NO_SUNDAYS = wholeWords(
  "(?:no|not|except|closed)(?: on)? sundays?|sundays? (?:off|closed)|रविवार (?:को )?(?:बंद|छुट्टी)|संडे (?:को )?(?:बंद|छुट्टी)|(?:cerrado|menos|excepto) (?:los )?domingos?|domingos? cerrado|no (?:trabajo |abro )?(?:los )?domingos?",
);
const HOURS = /\b\d{1,2}(?::\d{2})?\s*(?:am|pm)?\s*(?:to|-|–|a)\s*\d{1,2}(?::\d{2})?\s*(?:am|pm)\b/iu;
const NOT_A_PERSON = wholeWords("दुकानदार|मालिक|यहाँ|यहां|आपका|भी");

function ownerNameIn(description: string): string | undefined {
  const names = OWNER_NAMES.map((pattern) => description.match(pattern)?.[1]);
  const isTrade = (word: string) => TRADES.some((trade) => trade.pattern.test(normalise(word)));
  // "मैं बढ़ई हूँ" gives a trade, where "मैं रमेश हूँ" gives a name.
  return names.find((name) => name !== undefined && !isTrade(name) && !NOT_A_PERSON.test(normalise(name)));
}

/** A plain name from the trade and town, in one script and in the language's own order. */
function placeholderName(trade: Trade, place: Place | undefined, lang: LanguageCode): string {
  const town = place && townName(place, lang);
  const words = lang === "es" ? [trade.business.es, town] : [town, trade.business[lang]];
  return words.filter(Boolean).join(" ");
}

function townName(place: Place, lang: LanguageCode): string | null {
  return lang === "hi" ? place.hindiName : place.name;
}

function hoursIn(description: string, text: string, closedLine: string): string {
  const hours = description.match(HOURS)?.[0] ?? "";
  if (!NO_SUNDAYS.test(text)) return hours;
  return hours ? `${hours}, ${closedLine.charAt(0).toLowerCase()}${closedLine.slice(1)}` : closedLine;
}

function countryFrom(description: string, place: Place | undefined, lang: LanguageCode): Country {
  if (place) return place.country;
  if (/₹|\b(?:rs|inr|rupees?)\b|रुप/iu.test(description) || lang === "hi") return "IN";
  if (description.includes("£")) return "GB";
  if (description.includes("€")) return "ES";
  return lang === "es" ? "MX" : "US";
}

function answeringLanguages(country: Country, ownerLanguage: LanguageCode): LanguageCode[] {
  return [...new Set([ownerLanguage, ...COUNTRY_DEFAULTS[country].languages])];
}

/** Drafts a profile from the owner's own sentence, and lists everything we had to guess. */
export function draftFromSentence(description: string): Draft {
  const text = normalise(description);
  const lang = detectByText(description) ?? "en";
  const lines = DRAFT_LINES[lang];
  const known = TRADES.find((trade) => trade.pattern.test(text));
  const trade = known ?? GENERIC_TRADE;
  const place = PLACES.find((candidate) => candidate.pattern.test(text));
  const country = countryFrom(description, place, lang);
  const defaults = COUNTRY_DEFAULTS[country];
  const businessName = description.match(BUSINESS_NAME)?.[1]?.trim();
  const ownerName = ownerNameIn(description);
  const { services, hasUnnamed } = statedPrices(description, lines.unnamedService);

  const profile = BusinessProfile.parse({
    name: (businessName ?? placeholderName(trade, place, lang)).slice(0, 80),
    ownerName: (ownerName ?? lines.owner).slice(0, 60),
    trade: trade.trade[lang],
    area: (place && townName(place, lang)) ?? place?.name ?? "",
    country,
    timezone: place?.timezone ?? defaults.timezone,
    currency: defaults.currency,
    services,
    hours: hoursIn(description, text, lines.closed),
    questions: [trade.question[lang], ...lines.questions],
    languages: answeringLanguages(country, lang),
    ownerLanguage: lang,
  });
  const assumptions = [
    !businessName && lines.noName,
    !ownerName && lines.noOwner,
    !known && lines.noTrade,
    !place && lines.noArea,
    services.length === 0 && lines.noPrice,
    hasUnnamed && lines.noServiceName,
    !HOURS.test(description) && lines.noHours,
    lines.languages,
  ].filter((line) => line !== false);
  return { profile, assumptions };
}
