import type { Brain } from "../brain/brain.js";
import type { Calls } from "../call/calls.js";
import type { Config } from "../config.js";
import type { DailyLimits } from "../limits/daily.js";
import type { OneTimeTokens } from "../limits/one-time.js";
import type { VisitorLimits } from "../limits/visitors.js";
import type { PracticePlaces } from "../practice/places.js";
import type { PracticeTicket } from "../practice/routes.js";
import type { Speech } from "../speech/speech.js";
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
  practising: PracticePlaces;
  limits: DailyLimits;
  /** Null until a speech service is set up. Practice calls then use the browser's own voice. */
  speech: Speech | null;
  /** Null until Twilio is set up. */
  line: PhoneLine | null;
  now: () => Date;
}
