import type { EmergencyKind } from "../call.ts";
import { normalise, wholeWords } from "./text.ts";

const EMERGENCIES: [EmergencyKind, RegExp][] = [
  ["gas", wholeWords("gas leak(?:ing)?|leaking gas|gas is leaking|smell(?:s|ing)?(?: of| like)? gas|गैस (?:लीक|रिस|की बदबू|की गंध|की महक)[\\p{L}\\p{M}]*|(?:fuga|escape|olor) (?:de|a) gas|huele a gas")],
  ["fire", wholeWords("on fire|there'?s a fire|there is a fire|house fire|caught fire|flames|आग लग[\\p{L}\\p{M}]*|se está quemando|hay fuego|hay un incendio|incendio")],
  ["injury", wholeWords("bleeding|unconscious|not breathing|can'?t breathe|badly hurt|seriously hurt|injured|खून बह[\\p{L}\\p{M}]*|ख़ून बह[\\p{L}\\p{M}]*|बेहोश|चोट लग[\\p{L}\\p{M}]*|साँस नहीं|सांस नहीं|sangrando|inconsciente|no (?:puede )?respira[r]?|herid[oa]")],
  ["electric", wholeWords("electric shock|electrocuted|live wire|sparking|sparks|करंट लग[\\p{L}\\p{M}]*|चिंगारी|शॉर्ट सर्किट|descarga eléctrica|electrocutad[oa]|chispas")],
  ["flood", wholeWords("burst pipe|pipe (?:has )?burst|flood(?:ed|ing)|water everywhere|पाइप फट[\\p{L}\\p{M}]*|पानी भर[\\p{L}\\p{M}]*|(?:tubería|caño) (?:rota|reventada|roto)|inundad[oa]|inundación|inundando")],
];

const DENIED = wholeWords("no|not|isn't|नहीं|sin|no hay");

/** Spots danger in the caller's words. Gas and fire outrank the rest. */
export function detectEmergency(callerText: string): EmergencyKind | null {
  const text = normalise(callerText);
  for (const [kind, pattern] of EMERGENCIES) {
    const match = pattern.exec(text);
    if (!match) continue;
    const before = text.slice(Math.max(0, match.index - 12), match.index);
    if (!DENIED.test(before)) return kind;
  }
  return null;
}

const ABUSE = wholeWords(
  "fuck (?:you|off)|bitch|bastard|asshole|motherfucker|मादरचोद|बहनचोद|चूतिया|भोसड़ी[\\p{L}\\p{M}]*|हरामी|puta|hijo de puta|pendejo|cabrón|vete a la mierda",
);

export function isAbusive(callerText: string): boolean {
  return ABUSE.test(normalise(callerText));
}
