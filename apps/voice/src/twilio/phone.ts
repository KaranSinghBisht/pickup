import twilio from "twilio";
import type { TwilioConfig } from "../config.js";

export interface OutgoingCall {
  to: string;
  from: string;
  /** What to do once someone picks up, or a webhook that first hears whether it was a machine. */
  onAnswer: { twiml: string } | { webhook: string };
  maxSeconds: number;
  /** Told once when the call is over, answered or not. */
  statusUrl: string;
}

/** The one thing we ask Twilio's API to do. Tests replace it. */
export interface Phone {
  call(details: OutgoingCall): Promise<void>;
}

const RING_SECONDS = 25;
const REQUEST_TIMEOUT_MS = 10_000;
/** Twilio hangs up by itself this long after our own time limit, if that ever fails. */
const OVERTIME_SECONDS = 30;
/** More than Twilio needs to dial, and to report the end. */
const REPORT_SECONDS = 60;
/** The customer hears silence while Twilio decides, so it gets less than its usual 30 seconds. */
const MACHINE_CHECK_SECONDS = 8;

/** The longest we can wait to hear how a call went: ringing, checking for a machine, talking and reporting. */
export const longestWaitMs = (maxSeconds: number) =>
  (RING_SECONDS + MACHINE_CHECK_SECONDS + maxSeconds + OVERTIME_SECONDS + REPORT_SECONDS) * 1000;

/** Twilio only passes on who answered when it has to ask a webhook what to do next. */
const answering = (onAnswer: OutgoingCall["onAnswer"]) =>
  "twiml" in onAnswer
    ? { twiml: onAnswer.twiml }
    : { url: onAnswer.webhook, method: "POST", machineDetection: "Enable", machineDetectionTimeout: MACHINE_CHECK_SECONDS };

export function twilioPhone({ accountSid, authToken }: TwilioConfig): Phone {
  const client = twilio(accountSid, authToken, { timeout: REQUEST_TIMEOUT_MS });
  return {
    async call({ to, from, onAnswer, maxSeconds, statusUrl }) {
      await client.calls.create({
        to,
        from,
        ...answering(onAnswer),
        timeout: RING_SECONDS,
        timeLimit: maxSeconds + OVERTIME_SECONDS,
        statusCallback: statusUrl,
        statusCallbackMethod: "POST",
        // Also sent when the line is busy, nobody answers or the call fails.
        statusCallbackEvent: ["completed"],
      });
    },
  };
}

export function browserToken(config: TwilioConfig & { browser: NonNullable<TwilioConfig["browser"]> }, identity: string, seconds: number) {
  const { AccessToken } = twilio.jwt;
  const { apiKeySid, apiKeySecret, appSid } = config.browser;
  const token = new AccessToken(config.accountSid, apiKeySid, apiKeySecret, { identity, ttl: seconds });
  token.addGrant(new AccessToken.VoiceGrant({ outgoingApplicationSid: appSid, incomingAllow: false }));
  return token.toJwt();
}
