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

  private takeIp(visitor: Visitor) {
    return visitor.ip === null || this.perIp.take(visitor.ip);
  }

  private require(allowed: boolean) {
    if (!allowed) throw new AppError("too_many", 429, "That's a lot of calls in one hour. Please try again a little later.");
  }
}
