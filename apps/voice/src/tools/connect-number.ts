import { Health } from "@pickup/core";
import twilio from "twilio";
import { loadConfig } from "../config.js";
import { describeError } from "../errors.js";

const print = (line: string) => process.stdout.write(`${line}\n`);

/**
 * Points our Twilio number at this voice server. Run it again whenever
 * VOICE_PUBLIC_URL changes, which a temporary tunnel does every time it starts.
 */
async function main(): Promise<void> {
  const { twilio: settings, publicUrl } = loadConfig(process.env);
  if (!settings || !publicUrl) throw new Error("Fill in the Twilio settings and VOICE_PUBLIC_URL in .env first.");
  const health = await fetch(`${publicUrl}/health`, { signal: AbortSignal.timeout(10_000) });
  if (!health.ok) throw new Error("The voice server doesn't answer at VOICE_PUBLIC_URL. Start it and the tunnel first.");
  if (!Health.parse(await health.json()).phone) throw new Error("The voice server is running without its Twilio settings. Restart it first.");
  const client = twilio(settings.accountSid, settings.authToken, { timeout: 10_000 });
  const [number] = await client.incomingPhoneNumbers.list({ phoneNumber: settings.demoNumber, limit: 1 });
  if (number?.phoneNumber !== settings.demoNumber) throw new Error("TWILIO_DEMO_NUMBER isn't one of this account's numbers. Write it in full, such as +14155550123.");
  // Twilio ignores the address below while either of these is set.
  if (number.voiceApplicationSid || number.trunkSid) throw new Error("This number answers with a TwiML app or a SIP trunk. Take that off in the Twilio console first.");
  const voiceUrl = `${publicUrl}/twilio/voice`;
  await client.incomingPhoneNumbers(number.sid).update({ voiceUrl, voiceMethod: "POST" });
  print(`Calls to the number ending ${settings.demoNumber.slice(-2)} now go to ${voiceUrl}`);
  print(`Before this they went to: ${number.voiceUrl || "nowhere"}`);
}

main().catch((error: unknown) => {
  process.stderr.write(`${describeError(error)}\n`);
  process.exitCode = 1;
});
