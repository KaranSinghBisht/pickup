import type { BusinessProfile, Service } from "../business.ts";
import { normalise, wholeWords } from "./text.ts";

/*
 * A price can be on the owner's list and still be wrong: "a water heater repair is $89", when $89 is
 * the visit. This only objects when the sentence names a service and the price belongs to another one
 * that it doesn't mention. "It's $89" names nothing, so it's left alone.
 */

const JOINING_WORDS = new Set("and the for per with of or in on to an de la el los las con por para each every और का की के में".split(" "));
const VISIT = wholeWords("visits?|call-?outs?|visitas?|विज़िट|विजिट");
/** Other ways to talk about a visit. */
const COMING = wholeWords(
  "visits?|call-?outs?|(?:come|comes|coming|send|sending|get|gets|getting)(?: \\p{L}+)? (?:out|over|round|there|by)|trip|visitas?|venir|ir a (?:su|la) casa|विज़िट|विजिट|आने|आना",
);

const wordsOf = (name: string): string[] =>
  (normalise(name).replace(/'s(?!\p{L})/gu, "").match(/[\p{L}\p{M}\p{N}]+/gu) ?? [])
    .filter((word) => word.length > 1 && !JOINING_WORDS.has(word))
    .map((word) => (word.length > 3 ? word.replace(/s$/, "") : word));

const has = (text: string, word: string) =>
  new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${word}(?:s|es|ing|ed)?(?![\\p{L}\\p{M}\\p{N}])`, "u").test(text);

/** The words that tell this service from the owner's others: "water heater", not the "repair" they share. */
function ownWords(service: Service, services: readonly Service[]): string[] {
  const others = new Set(services.filter((each) => each !== service).flatMap(({ name }) => wordsOf(name)));
  return wordsOf(service.name).filter((word) => !others.has(word));
}

function isNamed(text: string, service: Service, services: readonly Service[]): boolean {
  const own = ownWords(service, services);
  const visit = normalise(service.name).match(VISIT)?.[0];
  return (own.length > 0 && own.every((word) => has(text, word))) || (visit !== undefined && has(text, visit));
}

function isMentioned(text: string, service: Service, services: readonly Service[]): boolean {
  const all = wordsOf(service.name);
  const hints = [...ownWords(service, services), ...wordsOf(service.priceNote)];
  return (
    hints.some((word) => has(text, word)) ||
    (all.length > 0 && all.every((word) => has(text, word))) ||
    (VISIT.test(normalise(service.name)) && COMING.test(text))
  );
}

/** Why a price the owner did list doesn't belong to the service named beside it, or null. Takes normalised text. */
export function listedPriceProblem(
  text: string,
  amounts: readonly number[],
  profile: BusinessProfile,
  amountsOf: (note: string) => number[],
): string | null {
  const { services, notes } = profile;
  const named = services.filter((service) => isNamed(text, service, services));
  if (named.length === 0) return null;
  const mentioned = services.filter((service) => isMentioned(text, service, services));
  const isListed = (amount: number) => services.some(({ price }) => price === amount);
  const inNote = (amount: number) =>
    notes.some((note) => amountsOf(note).includes(amount) && (!isListed(amount) || named.some((service) => isNamed(normalise(note), service, services))));
  const wrong = amounts.find((amount) => !mentioned.some(({ price }) => price === amount) && !inNote(amount));
  return wrong === undefined ? null : `${wrong} isn't the owner's price for ${named[0]!.name}`;
}
