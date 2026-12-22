import { normalise, type Service } from "@pickup/core";

const LINK = "(an?|per|each|for|por|la|el|cada|प्रति|हर)";
const THING = `(?:\\s+${LINK}\\s+([\\p{L}\\p{M}]+(?: [\\p{L}\\p{M}]+){0,3}))?`;
const NUMBER = "(\\d[\\d,]*(?:\\.\\d+)?)";
const PRICES = [
  new RegExp(`(?:[₹$£€]|(?<![\\p{L}])(?:Rs\\.?|INR|USD))\\s*${NUMBER}${THING}`, "giu"),
  new RegExp(`${NUMBER}\\s*(?:rupees?|dollars?|pesos?|euros?|d[oó]lares|रुपये|रुपए)${THING}`, "giu"),
];
const CLAUSE_START = /[.;!?।\n]|,(?!\d)/u;
const MAX_PRICE = 10_000_000;
const MAX_WORDS = 4;

const set = (words: string) => new Set(normalise(words).split(" "));
/** Words between a service and its price: "haircuts are $40", "विज़िट के ₹300". */
const JOINING = set(
  "is are was cost costs for at from about around start starts starting only just के का की में लिए सिर्फ cuesta cuestan vale valen a por de desde son es : - – =",
);
/** Words that can't be part of a service's name, so the name starts after them. */
const NOT_A_NAME = set(
  "i i'm we my our you and but with the a an charge do offer run take have in y pero con mi mis un una unos unas el la los las cobro cobramos hago tengo en और मैं मेरा मेरी हम हमारा हूँ है हैं लेता लेती लेते एक",
);
/** What a rate is counted in. "$25 an hour" says how it's charged, not what for. */
const UNITS = set("hour hours day person head room km mile hora día persona habitación घंटा घंटे दिन व्यक्ति कमरा");
const ENDS_THING = set("and but no with in on y pero sin en con और");

const isIn = (words: Set<string>, word: string) => words.has(normalise(word));

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The words just before a price, in the same clause, that name what it's for. */
function namedBefore(text: string, priceAt: number): string {
  const words = (text.slice(0, priceAt).split(CLAUSE_START).at(-1) ?? "").split(/\s+/).filter(Boolean);
  while (words.length > 0 && isIn(JOINING, words.at(-1) ?? "")) words.pop();
  const from = words.findLastIndex((word) => isIn(NOT_A_NAME, word)) + 1;
  return words.slice(from).slice(-MAX_WORDS).join(" ").replace(/:$/, "");
}

function namedAfter(phrase: string | undefined): string {
  const words = (phrase ?? "").split(" ");
  const end = words.findIndex((word) => isIn(ENDS_THING, word));
  const kept = end === -1 ? words : words.slice(0, end);
  return (isIn(NOT_A_NAME, kept[0] ?? "") ? kept.slice(1) : kept).join(" ");
}

function noteFor(link: string | undefined, thing: string): string {
  if (!link || !thing || /^(?:for)$/iu.test(link)) return "";
  return `${/^an?$/iu.test(link) ? "per" : link.toLowerCase()} ${thing}`;
}

export interface StatedPrices {
  services: Service[];
  /** True when a price came with no word for what it buys. */
  hasUnnamed: boolean;
}

const latinDigits = (text: string) =>
  text.replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - "०".charCodeAt(0)));

/** Every price the owner wrote, named with their own words and never with a guess. */
export function statedPrices(description: string, unnamed: string): StatedPrices {
  const text = latinDigits(description);
  const services: Service[] = [];
  let hasUnnamed = false;
  for (const match of PRICES.flatMap((pattern) => [...text.matchAll(pattern)]).sort((a, b) => a.index - b.index)) {
    const [, digits = "", link, phrase] = match;
    const price = Number(digits.replace(/,/g, ""));
    if (price > MAX_PRICE) continue;
    const thing = namedAfter(phrase);
    const words = (thing && !isIn(UNITS, thing) ? thing : namedBefore(text, match.index)).slice(0, 80);
    const name = capitalise(words) || unnamed;
    if (services.some((service) => service.name === name && service.price === price)) continue;
    hasUnnamed ||= !words;
    services.push({ name, price, priceNote: noteFor(link, thing).slice(0, 60) });
  }
  return { services: services.slice(0, 20), hasUnnamed };
}
