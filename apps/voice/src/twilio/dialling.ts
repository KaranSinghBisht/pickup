import { AppError } from "../errors.js";

const codes = (list: string) => list.split(" ");

/**
 * +1 also covers other countries and paid services, a common target for toll
 * fraud. Area codes from NANPA's report and prices from Twilio's list, both
 * Dec 22, 2026. A normal US or Canadian call costs $0.014 a minute.
 */
const REFUSED_AREA_CODES = new Set([
  // Caribbean countries and Bermuda, $0.06 to $0.72 a minute.
  ...codes("242 246 264 268 284 345 441 473 649 658 664 721 758 767 784 809 829 849 868 869 876"),
  // US Virgin Islands, Northern Marianas, Guam, American Samoa, northern Canada: $0.05 to $0.46.
  ...codes("340 670 671 684 867"),
  // Premium, personal, carrier and government services.
  ...codes("500 521 522 523 524 525 526 527 528 529 532 533 535 538 542 543 544 566 577 588 600 622 633 700 710 900"),
  // Toll-free. No customer calls from one, so nobody there is waiting for us.
  ...codes("800 822 833 844 855 866 877 888"),
]);
/** Area code, then exchange, then four digits. */
const PLUS_ONE = /^\+1([2-9]\d{2})([2-9]\d{2})\d{4}$/;
const PREMIUM_EXCHANGE = "976";

const notAllowed = () =>
  new AppError("country_not_allowed", 400, "We can't call numbers in that country yet. Try a practice call instead.");

/** Refuses numbers outside the places we're willing to pay to dial. */
export function requireDiallable(number: string, prefixes: readonly string[]): void {
  const allowedBy = prefixes.filter((prefix) => number.startsWith(prefix)).sort((a, b) => b.length - a.length)[0];
  if (!allowedBy) throw notAllowed();
  if (!number.startsWith("+1")) return;
  const [, areaCode = "", exchange] = PLUS_ONE.exec(number) ?? [];
  if (!areaCode) throw new AppError("bad_number", 400, "That isn't a full US or Canadian number. Check it and try again.");
  // A longer setting such as "+1876" allows that place on purpose.
  const isRefused = allowedBy === "+1" && REFUSED_AREA_CODES.has(areaCode);
  if (isRefused || exchange === PREMIUM_EXCHANGE) throw notAllowed();
}
