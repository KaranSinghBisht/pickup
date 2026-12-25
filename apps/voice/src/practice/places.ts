import { Slots } from "../limits/slots.js";
import { networkOf, type Visitor } from "../limits/visitors.js";

const PER_VISITOR = 2;
/** Clearing cookies makes a new visitor, so an address is limited too. */
const PER_ADDRESS = 4;
/** Six addresses would have to work together to keep everybody else out. */
const OVERALL = 24;

/** The practice calls open right now, and who has them. */
export class PracticePlaces {
  private readonly visitors = new Slots(PER_VISITOR, OVERALL);
  private readonly addresses = new Slots(PER_ADDRESS, OVERALL);

  hasRoom({ ownerId, ip }: Visitor): boolean {
    return this.visitors.hasRoom(ownerId) && (ip === null || this.addresses.hasRoom(networkOf(ip, 4)));
  }

  /** Takes a place and returns the way to give it back, or null when there's none left. */
  take(visitor: Visitor): (() => void) | null {
    if (!this.hasRoom(visitor)) return null;
    const { ownerId, ip } = visitor;
    const leave = [this.visitors.take(ownerId), ip === null ? null : this.addresses.take(networkOf(ip, 4))];
    return () => leave.forEach((giveBack) => giveBack?.());
  }
}
