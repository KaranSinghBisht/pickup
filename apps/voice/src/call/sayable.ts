import { amountsIn, commitmentIn, isAbusive, normalise, priceProblem, wholeWords, type BusinessProfile } from "@pickup/core";

/** Said in the owner's name, these sound like the owner agreeing to something. */
const AGREEMENT = wholeWords(
  "booked|confirmed|guarantee[ds]?|scheduled|reserved|promised?|approved|agreed|पक्का|पक्की|बुक|कन्फर्म|कन्फ़र्म|गारंटी|तय|confirmad[oa]s?|reservad[oa]s?|garantiz\\p{L}+|garantía|agendad[oa]s?|programad[oa]s?|prometid[oa]s?|aprobad[oa]s?",
);
/** Someone can hide behind another person's number, so our call back must not sound like a scam for them. */
const SECRETS = wholeWords("codes?|passcodes?|passwords?|pin|otp|bank|कोड|पासवर्ड|पिन|ओटीपी|बैंक|códigos?|contraseñas?|claves?|banco");
const LONG_NUMBER = /\d(?:[\s.()-]*\d){4,}/;
const LINK = /https?:|www\.|\p{L}\.(?:com|net|org|in|io|co)(?!\p{L})/u;

/**
 * True when our own voice may repeat how the caller described the job. A caller
 * can say anything, and on a call back it's heard as coming from the owner.
 */
export function isSayable(job: string, profile: BusinessProfile): boolean {
  const text = normalise(job);
  const hasPrice = amountsIn(job).length > 0 || priceProblem(job, profile) !== null;
  const isTrick = SECRETS.test(text) || LONG_NUMBER.test(text) || LINK.test(text) || isAbusive(job);
  return !hasPrice && !isTrick && commitmentIn(job) === null && !AGREEMENT.test(text);
}
