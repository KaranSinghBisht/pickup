import type { Brain } from "../brain/brain.js";
import type { Calls } from "../call/calls.js";
import type { Config } from "../config.js";
import type { OneTimeTokens } from "../limits/one-time.js";
import type { Slots } from "../limits/slots.js";
import type { VisitorLimits } from "../limits/visitors.js";
import type { PracticeTicket } from "../practice/routes.js";
import type { Store } from "../store/store.js";
import type { PhoneLine } from "../twilio/phone-line.js";

/** What the routes work with, built once in app.ts. */
export interface Services {
  config: Config;
  store: Store;
  brain: Brain;
  backup: Brain;
  calls: Calls;
  visitors: VisitorLimits;
  practice: OneTimeTokens<PracticeTicket>;
  /** Practice calls open right now. */
  practising: Slots;
  /** Null until Twilio is set up. */
  line: PhoneLine | null;
  now: () => Date;
}
