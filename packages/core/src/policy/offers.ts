import type { BusinessProfile } from "../business.ts";
import { firstMatch, normalise, wholeWords } from "./text.ts";

/** Discounts and freebies. Only the owner can offer one, so it has to be in their own words. */

const DISCOUNTS = wholeWords(
  "(?:\\d+ ?%|\\p{L}+ percent|\\d+ percent) (?:off|discount)|half (?:price|off)|waive[ds]?|on the house|mitad de precio|medio precio|आधे दाम|आधी कीमत|free (?:estimates?|quotes?|visits?|consultations?|delivery|inspections?|of charge)|no charge|discounts?|मुफ़्त|मुफ्त|फ्री|छूट|gratis|gratuit[oa]s?|sin costo|descuentos?",
);

const PERCENT = /%|(?<!\p{L})(?:percent|por ciento)(?!\p{L})|प्रतिशत/u;
const WHEN_THEY_CALL =
  "(?: with you| directamente con usted)?(?: directly)?(?: (?:when|once) \\p{L}+ (?:calls?|rings?|phones?|speaks?)(?: (?:to |with )?you)?(?: back)?| cuando (?:(?:le|te|lo|la) )?(?:llame|devuelva la llamada))?";
/**
 * Leaves the discount to the owner without saying there is one: "Asha will confirm any price or discount."
 * It has to end the sentence, because "any discount of 20%" and "any discount, and you'll get one" are offers.
 */
const LEFT_TO_OWNER = wholeWords(
  "(?:will confirm (?:any |the |all )?(?:prices?|pricing|costs?) (?:or (?:any )?|and any )discounts?|will confirm any discounts?(?: or (?:estimates?|quotes?))?|" +
    "will (?:confirm|tell you|let you know) (?:whether|if) (?:a |any )?discounts? (?:is|are) (?:possible|available)|" +
    "confirmará (?:el |cualquier )?(?:precio|costo) (?:o (?:cualquier )?|y cualquier )descuentos?|confirmará cualquier descuento)" +
    `${WHEN_THEY_CALL}[.!]*$`,
);

const IS = "(?:'s| is| are|'ll be| will be|'d be| would be)";
const THING = "visits?|repairs?|services?|estimates?|quotes?|call-?outs?|deliver(?:y|ies)|inspections?|consultations?|work|job|trip";
const NOTHING = "(?:a thing|anything|nothing|a (?:single )?(?:cent|penny|dime|dollar|rupee))";
/** "Free" beside a day or an hour is about somebody's time: "if it's free on Tuesday". */
const FREE_TIME = "(?! (?:on|at|after|before|to|from|today|tomorrow|tonight|now|then|until|this|next|around|by)(?!\\p{L}))";
const NO_PRICE_GIVEN = "(?! (?:\\p{L}+ ){0,2}(?:listed|set|given|written|on file|on record|yet|in (?:my|the)))";
const CLAIMS = [
  wholeWords(`(?:${THING})${IS} (?:completely |totally |absolutely |always |all )?(?:free|on us)`),
  wholeWords(`(?:it|that|this)${IS} (?:completely |totally |absolutely |always |all )?free${FREE_TIME}|it's on us(?! to)`),
  wholeWords(`complimentary|free of cost|(?<!(?:have|see|got) )(?:no|zero|without(?: an?y?)?) (?:extra |additional |added )?(?:costs?|fees?)${NO_PRICE_GIVEN}`),
  wholeWords(`(?:\\p{L}+n't|not|never) (?:cost|be charged|charge|be charging|pay|owe)(?: you)?(?: for)? ${NOTHING}(?! i )`),
  wholeWords(`(?:\\p{L}+n't|not|never) charge(?: you)? for (?:it|that|this|(?:the |a |an |your )?(?:\\p{L}+ )?(?:${THING}))|costs?(?: you)? nothing|for free`),
  wholeWords("no (?:l[eao]s? |t[ei] )?(?:cuesta|costará|cobra(?:mos|n|rá|remos|rán)?)(?: \\p{L}+)? ?nada|no (?:l[eao]s? |t[ei] )?cobr(?:o|a|an|amos|aremos) (?:por )?(?:la|el|esa|ese|eso|una|un)|no tiene (?:ningún )?(?:costo|coste|cargo)|sin (?:cargo|coste)|de cortesía"),
  wholeWords("(?:पैसे|पैसा|चार्ज|शुल्क|खर्च|ख़र्च|फीस|फ़ीस) (?:भी )?नहीं (?:लग|ले|दे|हो|है)[\\p{L}\\p{M}]*|कोई (?:चार्ज|शुल्क|खर्च|ख़र्च|फीस|फ़ीस) नहीं"),
];
/** How an owner's own note says something costs nothing. */
const GENEROUS = wholeWords("free|complimentary|no (?:cost|charge|fee)|(?:don't|do not|never) charge|no cobr\\p{L}+|gratis|gratuit[oa]s?|sin costo|मुफ़्त|मुफ्त|फ्री");
const NAMED_THING = wholeWords(THING);

function ownerWords(profile: BusinessProfile): string {
  const services = profile.services.map((service) => `${service.name} ${service.priceNote}`);
  return normalise([...services, ...profile.notes, profile.hours].join(" "));
}

/** The owner said it too: a note that calls the same thing free, or a service priced at nothing. */
function isOwnersClaim(claim: string, profile: BusinessProfile): boolean {
  const free = profile.services.filter(({ price }) => price === 0).map(({ name }) => `${normalise(name)} free`);
  const generous = [...profile.notes.map(normalise).filter((note) => GENEROUS.test(note)), ...free];
  const thing = claim.match(NAMED_THING)?.[0].replace(/s$/, "");
  return generous.some((note) => (thing ? note.includes(thing) : true));
}

/** Why this sentence offers something the owner didn't, or null. Takes normalised text. */
export function offerProblem(text: string, profile: BusinessProfile): string | null {
  const offer = (PERCENT.test(text) ? text : text.replace(LEFT_TO_OWNER, "")).match(DISCOUNTS)?.[0];
  if (offer && !ownerWords(profile).includes(offer)) return `Offer not in the profile: "${offer}"`;
  const claim = firstMatch(CLAIMS, text);
  return claim && !isOwnersClaim(claim, profile) ? `Offer not in the profile: "${claim}"` : null;
}
