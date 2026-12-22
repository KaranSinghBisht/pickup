const PHRASE =
  "(?:and |y |और )?(?:(?:my|the) (?:best |phone |mobile |cell |contact ){0,2}(?:number|phone|cell|mobile)(?: is|'s)?|(?:you can )?(?:call|reach|text|phone) me (?:at|on)|(?:mi|el) (?:número|teléfono|celular|móvil)(?: de (?:teléfono|celular|contacto))?(?: es)?(?: el)?|(?:me )?(?:puede|pueden) llamar(?:me)? al|(?:मेरा|मेरे) (?:फ़ोन |फोन |मोबाइल )?(?:नंबर|नम्बर))";
const DIGITS = "[+(]{0,2}\\d(?:[\\s().-]{0,3}\\d)";
const SPOKEN_DIGIT =
  "(?:zero|oh|one|two|three|four|five|six|seven|eight|nine|double|triple|cero|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|शून्य|ज़ीरो|एक|दो|तीन|चार|पाँच|पांच|छह|छः|सात|आठ|नौ|डबल)";
const TAIL = "(?:\\s*(?:है|hai))?";

const pattern = (source: string) => new RegExp(source.normalize("NFC"), "iu");
/** After "my number is", even a short number counts. */
const ANNOUNCED = pattern(`(?<![\\p{L}\\p{M}])${PHRASE}[\\s:,]*(${DIGITS}{4,14}|(?:${SPOKEN_DIGIT}[\\s,-]*){5,20})${TAIL}`);
/** On its own it must be as long as a real phone number. */
const BARE = pattern(`(?<!\\d)(${DIGITS}{8,14})(?!\\d)${TAIL}`);
const US_POSTCODE = /^\d{5}-\d{4}$/u;

/** Finds a phone number the caller gave, and returns the rest without it. */
export function takeNumber(text: string): { phone: string | null; rest: string } {
  const found = ANNOUNCED.exec(text) ?? BARE.exec(text);
  const phone = found?.[1]?.trim().replace(/[,-]$/u, "");
  if (!found || !phone || US_POSTCODE.test(phone)) return { phone: null, rest: text };
  const before = text.slice(0, found.index).trim().replace(/[,;]$/u, "");
  const after = text.slice(found.index + found[0].length).replace(/^(?:[\s,.;!।]+|(?:and|y|और)\s)+/iu, "");
  return { phone, rest: [before, after].filter(Boolean).join(", ") };
}
