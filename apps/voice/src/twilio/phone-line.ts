import type { Business, CallbackOutcome, VoiceToken } from "@pickup/core";
import type { CallBack, DecidedCall } from "../call/decisions.js";
import type { Log } from "../call/session.js";
import type { TwilioConfig } from "../config.js";
import { AppError, describeError, phoneNotConnected } from "../errors.js";
import type { Admission, DailyLimits } from "../limits/daily.js";
import { OneTimeTokens } from "../limits/one-time.js";
import type { Store } from "../store/store.js";
import { requireDiallable } from "./dialling.js";
import { browserToken, longestWaitMs, type Phone } from "./phone.js";
import { busyTwiml, hangupTwiml, relayTwiml } from "./twiml.js";

/** Everything the relay socket needs to know about the call it carries. */
export interface Ticket {
  businessId: string;
  channel: "phone" | "browser";
  callerNumber: string | null;
  visitorId: string | null;
  /** The call we're phoning back about. */
  parentId: string | null;
  admission: Admission;
}

export interface PhoneLineDeps {
  twilio: TwilioConfig;
  publicUrl: string;
  prefixes: readonly string[];
  phone: Phone;
  store: Store;
  limits: DailyLimits;
  log: Log;
}

const TICKET_MS = 3 * 60 * 1000;
const BROWSER_TOKEN_SECONDS = 300;
/** Longer than any call we place, so Twilio's report that it's over always finds it. */
const PLACED_MS = 60 * 60 * 1000;

/** Twilio's words for a voicemail or fax. It also says "human", or "unknown" when it can't tell. */
const MACHINE = /^(?:machine|fax)/;

/** A call we placed and haven't heard the end of. */
interface Placed {
  business: Business;
  ticketId: string;
  attempt: Attempt | null;
  admission: Admission;
}

/** One try at phoning a customer back. A new try is a new decision, so its time tells them apart. */
interface Attempt {
  parentId: string;
  decidedAt: string;
}

/** Real calls: answering them, placing them, and letting a browser make one. */
export class PhoneLine {
  private readonly tickets = new OneTimeTokens<Ticket>(TICKET_MS);
  private readonly placed = new OneTimeTokens<Placed>(PLACED_MS);
  private readonly browsers = new OneTimeTokens<{ businessId: string; visitorId: string }>(BROWSER_TOKEN_SECONDS * 1000);

  constructor(private readonly deps: PhoneLineDeps) {}

  /** Answers Twilio's "a call is coming in" webhook. */
  async answer(from: string, to: string): Promise<string> {
    const caller = await this.whoIsCalling(from, to);
    if (!caller) return hangupTwiml();
    const { business, ...details } = caller;
    try {
      const source = details.channel === "browser" ? "browser" : "incoming";
      const admission = await this.deps.limits.admitCall(source, details.callerNumber);
      const ticketId = this.tickets.issue({ ...details, businessId: business.id, parentId: null, admission });
      return this.twimlFor(business, ticketId);
    } catch (error) {
      if (error instanceof AppError) return busyTwiml(business.profile);
      throw error;
    }
  }

  /** A call's line has opened. Gives its ticket once, with the call's full length held. */
  async connect(ticketId: string): Promise<Ticket | null> {
    const ticket = this.tickets.take(ticketId);
    if (ticket) await this.deps.limits.connect(ticket.admission);
    return ticket;
  }

  async callMe(business: Business, number: string, visitorId: string): Promise<void> {
    requireDiallable(number, this.deps.prefixes);
    const admission = await this.deps.limits.admitCall("outgoing", number);
    await this.dial(business, { channel: "phone", callerNumber: number, visitorId, parentId: null, admission }, number);
  }

  readonly callBack: CallBack = async (business: Business, call: DecidedCall) => {
    const number = call.callerNumber;
    if (!number) throw new Error("This call has no number to phone back");
    requireDiallable(number, this.deps.prefixes);
    const admission = await this.deps.limits.admitCall("outgoing", number);
    await this.dial(
      business,
      { channel: "phone", callerNumber: number, visitorId: call.visitorId, parentId: call.id, admission },
      number,
      { parentId: call.id, decidedAt: call.decision.decidedAt },
    );
  };

  /** A token for one browser call. Who is calling is remembered here, never taken from the browser. */
  browserToken(businessId: string, visitorId: string): VoiceToken {
    const { twilio } = this.deps;
    if (!twilio.browser) throw phoneNotConnected();
    const identity = this.browsers.issue({ businessId, visitorId });
    return {
      token: browserToken({ ...twilio, browser: twilio.browser }, identity, BROWSER_TOKEN_SECONDS),
      expiresAt: new Date(Date.now() + BROWSER_TOKEN_SECONDS * 1000).toISOString(),
    };
  }

  /** Someone, or something, picked up a call back. Only people are worth talking to. */
  async answered(placedId: string, answeredBy: string): Promise<string> {
    const call = this.placed.peek(placedId);
    if (!call) return hangupTwiml();
    if (!MACHINE.test(answeredBy)) return this.twimlFor(call.business, call.ticketId);
    if (call.attempt) await this.markFailed(call.attempt, "no_answer");
    return hangupTwiml();
  }

  /** Twilio says a call we placed is over, answered or not. */
  async ended(placedId: string, seconds: number): Promise<void> {
    const call = await this.release(placedId, seconds);
    if (call?.attempt) await this.markFailed(call.attempt, "no_answer");
  }

  /** If Twilio's report never comes, stop saying the customer is being called, so the owner can try again. */
  private giveUpLater(placedId: string, attempt: Attempt, maxSeconds: number): void {
    const giveUp = async () => {
      if (await this.release(placedId, 0)) await this.markFailed(attempt, null);
    };
    const onError = (error: unknown) =>
      this.deps.log.error({ callId: attempt.parentId, problem: describeError(error) }, "Giving up on a call back failed");
    setTimeout(() => void giveUp().catch(onError), longestWaitMs(maxSeconds)).unref();
  }

  /** Gives back the minutes a call held, and cancels its ticket if nobody used it. */
  private async release(placedId: string, seconds: number): Promise<Placed | null> {
    const call = this.placed.take(placedId);
    if (!call) return null;
    this.tickets.take(call.ticketId);
    await this.deps.limits.settle(call.admission, seconds);
    return call;
  }

  private async markFailed({ parentId, decidedAt }: Attempt, outcome: CallbackOutcome | null): Promise<void> {
    await this.deps.store.updateCall(parentId, (call) => {
      const { decision } = call;
      // Once the customer has picked up, the call itself reports how it went.
      if (decision?.status !== "calling" || decision.callbackCallId) return call;
      // Twilio's report can come after the owner has asked for another try.
      if (decision.decidedAt !== decidedAt) return call;
      return { ...call, decision: { ...decision, status: "failed", outcome } };
    });
  }

  private async whoIsCalling(from: string, to: string) {
    const { store } = this.deps;
    if (!from.startsWith("client:")) {
      const business = await store.findBusinessByNumber(to);
      return business && { business, channel: "phone" as const, callerNumber: callerId(from), visitorId: null };
    }
    const browser = this.browsers.take(from.slice("client:".length));
    const business = browser && (await store.getBusiness(browser.businessId));
    return business && { business, channel: "browser" as const, callerNumber: null, visitorId: browser.visitorId };
  }

  private twimlFor(business: Business, ticket: string): string {
    return relayTwiml({ publicUrl: this.deps.publicUrl, ticket, profile: business.profile });
  }

  private async dial(business: Business, details: Omit<Ticket, "businessId">, to: string, attempt: Attempt | null = null): Promise<void> {
    const { phone, publicUrl, twilio } = this.deps;
    const { admission } = details;
    const ticketId = this.tickets.issue({ ...details, businessId: business.id });
    const placedId = this.placed.issue({ business, ticketId, attempt, admission });
    // Checking for a machine means a few seconds of silence. A visitor who asked to be rung is there, so they skip it.
    const onAnswer = attempt
      ? { webhook: `${publicUrl}/twilio/answered?call=${placedId}` }
      : { twiml: this.twimlFor(business, ticketId) };
    try {
      await phone.call({
        to,
        from: business.phoneNumber ?? twilio.demoNumber,
        onAnswer,
        maxSeconds: admission.seconds,
        statusUrl: `${publicUrl}/twilio/status?call=${placedId}`,
      });
      if (attempt) this.giveUpLater(placedId, attempt, admission.seconds);
    } catch (error) {
      // Twilio may have placed it and answered us too late. Without its ticket, that call hangs up.
      await this.release(placedId, 0);
      throw error;
    }
  }
}

/** Hidden numbers arrive as words such as "anonymous". */
const callerId = (from: string) => (/^\+\d{7,15}$/.test(from) ? from : null);
