import { describe, expect, it } from "vitest";
import { fromWallClock, nextAt, wallClock } from "../lib/zoned-time";

const AUSTIN = "America/Chicago";
const PUNE = "Asia/Kolkata";

describe("times in the business's own time zone", () => {
  it("reads 9 AM in Austin as Austin's 9 AM, wherever the owner's laptop is", () => {
    expect(fromWallClock("2026-12-23T09:00", AUSTIN)?.toISOString()).toBe("2026-12-23T15:00:00.000Z");
    expect(fromWallClock("2026-12-23T09:00", PUNE)?.toISOString()).toBe("2026-12-23T03:30:00.000Z");
  });

  it.each([
    ["summer", "2026-07-01T09:00", "2026-07-01T14:00:00.000Z"],
    ["the morning the clocks go forward", "2026-03-08T09:00", "2026-03-08T14:00:00.000Z"],
    ["just before they go forward", "2026-03-08T01:30", "2026-03-08T07:30:00.000Z"],
    ["the morning they go back", "2026-11-01T09:00", "2026-11-01T15:00:00.000Z"],
  ])("handles %s", (_name, value, expected) => {
    expect(fromWallClock(value, AUSTIN)?.toISOString()).toBe(expected);
  });

  it("goes there and back", () => {
    for (const zone of [AUSTIN, PUNE, "Europe/London", "UTC"]) {
      const moment = new Date("2026-12-31T23:45:00Z");
      expect(fromWallClock(wallClock(moment, zone), zone)).toEqual(moment);
    }
  });

  it("says midnight as 00, not 24", () => {
    expect(wallClock(new Date("2026-12-23T06:00:00Z"), AUSTIN)).toBe("2026-12-23T00:00");
  });

  it("offers the next 9 AM there", () => {
    expect(nextAt(9, AUSTIN, new Date("2026-12-22T13:58:00Z"))).toBe("2026-12-22T09:00");
    expect(nextAt(9, AUSTIN, new Date("2026-12-22T15:00:00Z"))).toBe("2026-12-23T09:00");
    expect(nextAt(9, AUSTIN, new Date("2027-01-01T04:00:00Z"))).toBe("2027-01-01T09:00");
  });

  it("refuses a time the clocks skip when they go forward", () => {
    expect(fromWallClock("2026-03-08T02:30", AUSTIN)).toBeNull();
    expect(fromWallClock("2027-03-28T01:30", "Europe/London")).toBeNull();
    expect(fromWallClock("2026-03-08T03:00", AUSTIN)?.toISOString()).toBe("2026-03-08T08:00:00.000Z");
  });

  it("takes a time the clocks repeat as one of the two", () => {
    expect(["2026-11-01T06:30:00.000Z", "2026-11-01T07:30:00.000Z"]).toContain(fromWallClock("2026-11-01T01:30", AUSTIN)?.toISOString());
  });

  it("refuses what isn't a time", () => {
    expect(fromWallClock("", AUSTIN)).toBeNull();
  });
});
