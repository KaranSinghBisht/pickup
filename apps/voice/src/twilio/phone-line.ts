import type { Business, VoiceToken } from "@pickup/core";
import { setDecisionStatus, type CallBack, type DecidedCall } from "../call/decisions.js";
import type { TwilioConfig } from "../config.js";
import { AppError, phoneNotConnected } from "../errors.js";
import type { Admission, DailyLimits } from "../limits/daily.js";
import { OneTimeTokens } from "../limits/one-time.js";
import type { Store } from "../store/store.js";
import { requireDiallable } from "./dialling.js";
import { browserToken, type Phone } from "./phone.js";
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
}

const TICKET_MS = 3 * 60 * 1000;
const BROWSER_TOKEN_SECONDS = 300;

/** Real calls: answering them, placing them, and letting a browser make one. */
export class PhoneLine {
  readonly tickets = new OneTimeTokens<Ticket>(TICKET_MS);
  private readonly browsers = new OneTimeTokens<{ businessId: string; visitorId: string }>(BROWSER_TOKEN_SECONDS * 1000);

  constructor(private readonly deps: PhoneLineDeps) {}

  /** Answers Twilio's "a call is coming in" webhook. */
  async answer(from: string, to: string): Promise<string> {
    const caller = await this.whoIsCalling(from, to);
    if (!caller) return hangupTwiml();
    const { business, ...details } = caller;
    try {
      const admission = await this.deps.limits.admitCall(details.callerNumber);
      return this.twimlFor(business, { ...details, parentId: null, admission });
    } catch (error) {
      if (error instanceof AppError) return busyTwiml(business.profile);
      throw error;
    }
  }

  async callMe(business: Business, number: string, visitorId: string): Promise<void> {
    requireDiallable(number, this.deps.prefixes);
    const admission = await this.deps.limits.admitCall(number);
    await this.dial(business, { channel: "phone", callerNumber: number, visitorId, parentId: null, admission }, number);
  }

  readonly callBack: CallBack = async (business: Business, call: DecidedCall) => {
    const number = call.callerNumber;
    if (!number) throw new Error("This call has no number to phone back");
    requireDiallable(number, this.deps.prefixes);
    const admission = await this.deps.limits.admitCall(null);
    await setDecisionStatus(this.deps.store, call.id, "calling");
    await this.dial(
      business,
      { channel: "phone", callerNumber: number, visitorId: call.visitorId, parentId: call.id, admission },
      number,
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

  /** Twilio says a callback is over. If nobody picked up, tell the owner. */
  async callbackEnded(parentId: string): Promise<void> {
    await this.deps.store.updateCall(parentId, (call) => {
      const { decision } = call;
      // Once the customer has picked up, the call itself reports how it went.
      if (decision?.status !== "calling" || decision.callbackCallId) return call;
      return { ...call, decision: { ...decision, status: "failed", outcome: "no_answer" } };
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

  private twimlFor(business: Business, details: Omit<Ticket, "businessId">): string {
    const ticket = this.tickets.issue({ ...details, businessId: business.id });
    return relayTwiml({ publicUrl: this.deps.publicUrl, ticket, profile: business.profile });
  }

  private async dial(business: Business, details: Omit<Ticket, "businessId">, to: string): Promise<void> {
    const { phone, publicUrl, twilio } = this.deps;
    await phone.call({
      to,
      from: business.phoneNumber ?? twilio.demoNumber,
      twiml: this.twimlFor(business, details),
      maxSeconds: details.admission.seconds,
      statusUrl: details.parentId ? `${publicUrl}/twilio/status?call=${encodeURIComponent(details.parentId)}` : null,
    });
  }
}

/** Hidden numbers arrive as words such as "anonymous". */
const callerId = (from: string) => (/^\+\d{7,15}$/.test(from) ? from : null);
