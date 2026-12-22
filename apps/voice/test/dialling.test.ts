import { describe, expect, it } from "vitest";
import { requireDiallable } from "../src/twilio/dialling.js";

const DEFAULT = ["+1", "+91"];
const dial = (number: string, prefixes = DEFAULT) => () => requireDiallable(number, prefixes);
const withCode = (code: string) => `+1${code}5550123`;

/** NANPA's area code report, Dec 22, 2026: every geographic code outside the US and Canada. */
const OTHER_COUNTRIES =
  "242 246 264 268 284 345 441 473 649 658 664 721 758 767 784 809 829 849 868 869 876".split(" ");
/** The same report's codes for services instead of places. */
const SERVICES =
  "500 521 522 523 524 525 526 527 528 529 532 533 535 538 542 543 544 566 577 588 600 622 633 700 710 800 822 833 844 855 866 877 888 900".split(" ");
/** US territories and northern Canada, $0.05 to $0.46 a minute. Alaska costs $0.09 but is an ordinary US state. */
const COSTLY_PLACES = "340 670 671 684 867".split(" ");

describe("numbers we pay to dial", () => {
  it.each(["+14155550123", "+12125550123", "+14165550123", "+17875550123", "+19075550123", "+919822012345"])("allows %s", (number) => {
    expect(dial(number)).not.toThrow();
  });

  it.each([...OTHER_COUNTRIES, ...SERVICES, ...COSTLY_PLACES])("refuses area code %s", (code) => {
    expect(dial(withCode(code))).toThrow(expect.objectContaining({ code: "country_not_allowed" }));
  });

  it("refuses premium 976 numbers in any area code", () => {
    expect(dial("+14159760123")).toThrow(expect.objectContaining({ code: "country_not_allowed" }));
  });

  it.each(["+1415555012", "+141555501234", "+11155550123", "+14151550123", "+1911"])("refuses %s, which isn't a whole number", (number) => {
    expect(dial(number)).toThrow(expect.objectContaining({ code: "bad_number" }));
  });

  it("holds narrower settings to the same rules", () => {
    expect(dial("+14155550123", ["+1415"])).not.toThrow();
    expect(dial("+12125550123", ["+1415"])).toThrow(expect.objectContaining({ code: "country_not_allowed" }));
    expect(dial("+14159760123", ["+1415"])).toThrow(expect.objectContaining({ code: "country_not_allowed" }));
    expect(dial("+442079460000")).toThrow(expect.objectContaining({ code: "country_not_allowed" }));
  });

  it("lets the owner allow one costly place on purpose", () => {
    expect(dial("+18765550123", ["+1", "+1876"])).not.toThrow();
  });
});
