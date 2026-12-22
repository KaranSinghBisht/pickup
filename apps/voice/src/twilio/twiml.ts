import { LANGUAGES, PHRASES, type BusinessProfile, type LanguageCode } from "@pickup/core";
import twilio from "twilio";

/** ElevenLabs voices from Twilio's list. "multi" speaks every language on the line. */
const VOICES: Record<LanguageCode | "multi", string> = {
  multi: "ygiXC2Oa1BiHksD3WkJZ",
  en: "UgBBYS2sOqTuMpoF3BR0",
  hi: "IvLWq57RKibBrqZGpQrC",
  es: "uDhfdG2VwEjWZ4JYzggn",
};
/** Calls we place carry their TwiML inline, which Twilio limits to 4,000 characters. */
const MAX_HINTS_LENGTH = 1_000;

/** Names speech recognition is likely to miss. Commas separate hints, so none may contain one. */
function hintsFor(profile: BusinessProfile): string {
  const words = [profile.name, profile.ownerName, ...profile.area.split(","), ...profile.services.map(({ name }) => name)];
  const clean = words.map((word) => word.replace(/,/g, " ").trim()).filter(Boolean);
  return [...new Set(clean)].reduce((hints, word) => {
    const longer = hints ? `${hints},${word}` : word;
    return longer.length > MAX_HINTS_LENGTH ? hints : longer;
  }, "");
}

/** Hands the call to our socket, with a ticket saying which call it is. */
export function relayTwiml(input: { publicUrl: string; ticket: string; profile: BusinessProfile }): string {
  const { publicUrl, ticket, profile } = input;
  const only = profile.languages.length === 1 ? profile.languages[0] : undefined;
  const language = only ? LANGUAGES[only].locale : "multi";
  const response = new twilio.twiml.VoiceResponse();
  const connect = response.connect({ action: `${publicUrl}/twilio/ended`, method: "POST" });
  const providers = {
    ttsProvider: "ElevenLabs",
    voice: VOICES[only ?? "multi"],
    transcriptionProvider: "Deepgram",
    speechModel: "nova-3-general",
  };
  const relay = connect.conversationRelay({
    url: `${publicUrl.replace(/^https:/, "wss:")}/twilio/relay`,
    // A <Language> element alone only describes a language. This is what turns it on.
    language,
    ...providers,
    hints: hintsFor(profile),
    interruptible: "speech",
    echoPromptFiltering: true,
    // Twilio masks swearing by default, which would hide abuse from our own rule.
    profanityFilter: false,
  });
  relay.language({ code: language, ...providers });
  relay.parameter({ name: "ticket", value: ticket });
  return response.toString();
}

/** Says today's limit is reached, in the line's first language, and hangs up. */
export function busyTwiml(profile: BusinessProfile): string {
  const lang = profile.languages[0] ?? "en";
  const response = new twilio.twiml.VoiceResponse();
  response.say({ language: LANGUAGES[lang].locale as "en-US" | "hi-IN" | "es-US" }, PHRASES[lang].lineBusy);
  response.hangup();
  return response.toString();
}

export function hangupTwiml(): string {
  const response = new twilio.twiml.VoiceResponse();
  response.hangup();
  return response.toString();
}
