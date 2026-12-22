import { AppError } from "../errors.js";
import { SlidingWindow } from "./window.js";

const HOUR = 60 * 60 * 1000;

export interface Visitor {
  ownerId: string;
  /** Set by the web app from the visitor's own connection; null when unknown. */
  ip: string | null;
}

/** Hourly limits on the things a stranger on the website can start. */
export class VisitorLimits {
  private readonly practice = new SlidingWindow(30, HOUR);
  private readonly drafts = new SlidingWindow(20, HOUR);
  private readonly phone = new SlidingWindow(5, HOUR);
  private readonly perIp = new SlidingWindow(60, HOUR);
  private readonly phonePerIp = new SlidingWindow(8, HOUR);
  private readonly saves = new SlidingWindow(40, HOUR);
  private readonly newPerIp = new SlidingWindow(15, HOUR);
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
    const ipOk = visitor.ip === null || this.phonePerIp.take(visitor.ip);
    this.require(ipOk && this.phone.take(visitor.ownerId));
  }

  /** Storage is limited and we never delete a line to fit in another, so one address may only add a few. */
  takeNewBusiness(visitor: Visitor) {
    this.require(visitor.ip === null || this.newPerIp.take(visitor.ip), "new businesses");
    this.takeSave(visitor);
  }

  /** Creating or changing a business, or deciding on a practice call. Every save writes to disk, and a visitor can become a new one for free. */
  takeSave({ ownerId, ip }: Visitor) {
    const isAllowed = this.saves.take(ownerId) && (ip === null || this.savesPerIp.take(ip)) && this.savesOverall.take("everyone");
    this.require(isAllowed, "changes");
  }

  private takeIp(visitor: Visitor) {
    return visitor.ip === null || this.perIp.take(visitor.ip);
  }

  private require(allowed: boolean, what = "calls") {
    if (!allowed) throw new AppError("too_many", 429, `That's a lot of ${what} in one hour. Please try again a little later.`);
  }
}
