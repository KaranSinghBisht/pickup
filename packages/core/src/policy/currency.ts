import type { BusinessProfile } from "../business.ts";
import { normalise } from "./text.ts";

interface Money {
  words: string;
  sign: string | null;
  codes: RegExp;
}

const RUPEES: Money = {
  words: "rs\\.?|inr|rupees?|रुपये|रुपए|रुपयों|रुपया|रु\\.?",
  sign: "₹",
  codes: /^(?:INR|PKR|NPR|LKR|MUR|SCR)$/,
};
const DOLLARS: Money = {
  words: "usd|dollars?|bucks?|d[oó]lar(?:es)?|डॉलर",
  sign: "$",
  codes: /^(?:USD|CAD|AUD|NZD|SGD|HKD|TWD|JMD|TTD|BBD|BSD|BZD|FJD|BND|LRD|NAD)$/,
};
const PESOS: Money = { words: "pesos?|पेसो", sign: "$", codes: /^(?:MXN|COP|ARS|CLP|PHP|UYU|DOP|CUP)$/ };
const EUROS: Money = { words: "euros?|यूरो", sign: "€", codes: /^EUR$/ };
const POUNDS: Money = { words: "quid|pounds?|पाउंड", sign: "£", codes: /^(?:GBP|EGP|LBP|SYP|SDG|GIP|FKP|SHP)$/ };
const MONIES = [RUPEES, DOLLARS, PESOS, EUROS, POUNDS];

export const CURRENCY_WORDS = MONIES.map(({ words }) => words).join("|");
const said = (words: string, signs: string) => `(?:[${signs}]|(?<![\\p{L}\\p{M}])(?:${words})(?![\\p{L}\\p{M}]))`;
export const CURRENCY = said(CURRENCY_WORDS, "₹$€£");

/** Beside a number, so "how many pounds of pressure" and "in dollars" say nothing about a price. */
const beside = (currency: string) =>
  new RegExp(`${currency}\\s*\\d|\\d\\s*(?:(?:k|thousand|hundred|हज़ार|हजार|सौ|लाख|mil|lakhs?)\\s*)?${currency}`.normalize("NFC"), "u");

/** A price in somebody else's money: "€89" from a business that charges dollars. */
export function currencyProblem(text: string, profile: BusinessProfile): string | null {
  const own = MONIES.filter(({ codes }) => codes.test(profile.currency));
  const ownNotes = normalise([...profile.notes, ...profile.services.map(({ priceNote }) => priceNote)].join(" "));
  const foreign = MONIES.filter((money) => !own.includes(money)).find(({ words, sign }) => {
    // Reais are "R$" and there are others like it, so a sign proves nothing about a currency we don't know.
    const signs = own.length > 0 && !own.some((each) => each.sign === sign) ? (sign ?? "") : "";
    const pattern = signs ? said(words, signs) : `(?<![\\p{L}\\p{M}])(?:${words})(?![\\p{L}\\p{M}])`;
    return beside(pattern).test(text) && !new RegExp(pattern, "u").test(ownNotes);
  });
  return foreign ? `The price isn't in ${profile.currency}` : null;
}
