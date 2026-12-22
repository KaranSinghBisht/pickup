import twilio from "twilio";
import type { TwilioConfig } from "../config.js";

export interface OutgoingCall {
  to: string;
  from: string;
  twiml: string;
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

export function twilioPhone({ accountSid, authToken }: TwilioConfig): Phone {
  const client = twilio(accountSid, authToken, { timeout: REQUEST_TIMEOUT_MS });
  return {
    async call({ to, from, twiml, maxSeconds, statusUrl }) {
      await client.calls.create({
        to,
        from,
        twiml,
        timeout: RING_SECONDS,
        // Twilio hangs up by itself if our own time limit ever fails.
        timeLimit: maxSeconds + 30,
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
