import { AppError } from "../errors.js";
import { SlidingWindow } from "./window.js";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export interface Visitor {
  ownerId: string;
  /** Set by the web app from the visitor's own connection; null when unknown. */
  ip: string | null;
}

/**
 * The first groups of an IPv6 address, or the whole of an IPv4 one. One home or
 * server gets a whole /64, and often a /48, so counting full addresses counts nothing.
 */
export function networkOf(ip: string, groups: number): string {
  if (!ip.includes(":")) return ip;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)?.[1];
  if (mapped) return mapped;
  const [head = "", tail] = ip.toLowerCase().split("%")[0]?.split("::") ?? [];
  const [before, after] = [head, tail ?? ""].map((part) => (part ? part.split(":") : []));
  const zeros = tail === undefined ? 0 : Math.max(0, 8 - (before?.length ?? 0) - (after?.length ?? 0));
  const all = [...(before ?? []), ...Array<string>(zeros).fill("0"), ...(after ?? [])];
  return all.slice(0, groups).map((group) => group.replace(/^0+(?=.)/, "")).join(":");
}

/** Limits on the things a stranger on the website can start. */
export class VisitorLimits {
  private readonly practice = new SlidingWindow(30, HOUR);
  private readonly drafts = new SlidingWindow(20, HOUR);
  private readonly phone = new SlidingWindow(5, HOUR);
  /**
   * Drafts and practice calls, which spend the day's money: under a cent each, so this is less than half a
   * dollar. That's room for a whole office trying Pickup, and too little for one address to use up the day.
   */
  private readonly perIpDaily = new SlidingWindow(60, DAY);
  private readonly phonePerIp = new SlidingWindow(8, HOUR);
  private readonly saves = new SlidingWindow(40, HOUR);
  private readonly newPerIp = new SlidingWindow(15, HOUR);
  private readonly newPerIpDaily = new SlidingWindow(20, DAY);
  private readonly newPerNetworkDaily = new SlidingWindow(60, DAY);
  private readonly savesPerIp = new SlidingWindow(120, HOUR);
  private readonly savesOverall = new SlidingWindow(1_000, HOUR);

  takePractice(visitor: Visitor) {
    this.require(this.practice.take(visitor.ownerId) && this.takeIp(visitor));
  }

  takeDraft(visitor: Visitor) {
    this.require(this.drafts.take(visitor.ownerId) && this.takeIp(visitor));
  }

  /** Real calls cost money, so they get a tighter limit. */
  takePhone(visitor: Visitor) {
    const ipOk = visitor.ip === null || this.phonePerIp.take(networkOf(visitor.ip, 4));
    this.require(ipOk && this.phone.take(visitor.ownerId));
  }

  /** Storage is limited and we never delete a line to fit in another, so one address may only add a few. */
  takeNewBusiness(visitor: Visitor) {
    if (visitor.ip !== null) {
      const home = networkOf(visitor.ip, 4);
      this.require(this.newPerIp.take(home), "new businesses");
      const isAllowed = this.newPerIpDaily.take(home) && this.newPerNetworkDaily.take(networkOf(visitor.ip, 3));
      if (!isAllowed) throw new AppError("too_many", 429, "That's a lot of new businesses in one day. Please try again tomorrow.");
    }
    this.takeSave(visitor);
  }

  /** Creating or changing a business, or deciding on a practice call. Every save writes to disk, and a visitor can become a new one for free. */
  takeSave({ ownerId, ip }: Visitor) {
    const isAllowed = this.saves.take(ownerId) && (ip === null || this.savesPerIp.take(networkOf(ip, 4))) && this.savesOverall.take("everyone");
    this.require(isAllowed, "changes");
  }

  private takeIp(visitor: Visitor) {
    if (visitor.ip === null || this.perIpDaily.take(networkOf(visitor.ip, 4))) return true;
    throw new AppError("too_many", 429, "That's a lot of calls and setups in one day. Please try again tomorrow.");
  }

  private require(allowed: boolean, what = "calls") {
    if (!allowed) throw new AppError("too_many", 429, `That's a lot of ${what} in one hour. Please try again a little later.`);
  }
}
