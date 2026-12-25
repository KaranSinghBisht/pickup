import type { EmergencyKind } from "../call.ts";
import { wholeWords } from "./text.ts";

/** What people call the thing that sparks, smokes or shocks. */
const APPLIANCE =
  "outlet|socket|switch|plug|wires?|wiring|cables?|cord|panel|breaker|fuse box|lamp|light|lights|fridge|freezer|dryer|washer|washing machine|dishwasher|microwave|heater|boiler|furnace|oven|stove|cooker|kettle|toaster|charger|ac";
const PLACE = "house|home|kitchen|building|apartment|flat|garage|roof|attic|basement|room|bedroom|shop|shed|car|curtains?|sofa|couch|bed|wall|ceiling|something|everything";
const PERSON = "he|she|they|someone|somebody|husband|wife|son|daughter|mother|father|mom|mum|dad|brother|sister|kid|child|baby|friend|neighbou?r|worker|guy|man|woman";

const GAS = [
  "gas (?:is |was |keeps )?leak\\p{L}*|leaking gas|gas (?:is )?(?:escaping|hissing|coming out)|left the gas on",
  "smell(?:s|ed|ing)?(?: strongly| really)?(?: of| like| a lot of| lots of| some| the)?(?: strong)? gas(?! station)|gas(?:sy)? (?:smell|odou?r)|smell(?:s|ing)? gassy|odou?r of gas",
  "(?:carbon monoxide|co|gas) (?:alarm|detector)(?:'s| is| keeps| has been| just)? (?:going off|went off|goes off|sounding|ringing|blaring)|carbon monoxide (?:leak|poisoning)",
  "गैस (?:लीक|रिस|निकल)[\\p{L}\\p{M}]*|गैस (?:की|जैसी) (?:तेज़ |तेज |बहुत |हल्की )?(?:बदबू|गंध|महक|बू|स्मेल)|gas ki (?:badb\\p{L}+|smell|boo)",
  "(?:fuga|escape|olor)(?: fuerte)? (?:de|a) gas|huele (?:mucho |muy fuerte |fuerte |un poco |como )?a gas|(?:sale|saliendo|escapando)(?: el)? gas",
  "alarma de (?:gas|monóxido(?: de carbono)?) (?:está sonando|suena)|sonando la alarma de (?:gas|monóxido)|fuga de monóxido",
];

const FIRE = [
  "^fire$|on fire|there(?:'?s| is) a fire|house fire|caught fire|(?<!pilot )flames",
  `(?:${PLACE}|${APPLIANCE})(?:'s| is| are|'re| was| started)? burning(?! (?:hot|out|up gas))|burning down|burning smell|smell(?:s|ing)? (?:of |like )?(?:something |smoke|burning|burnt)(?: burning)?`,
  "smoke(?:'s| is| was| keeps)? (?:coming|pouring|billowing|everywhere|filling)|(?:full of|lots of|a lot of|seeing|i see|filled with) smoke|there(?:'?s| is) smoke(?! (?:damage|alarm|detector|stain))",
  `(?:${APPLIANCE})(?:'s| is| are| started| keeps)? smoking|(?<!pipe )(?<!pipe just )(?<!pipe has )exploded|explosion`,
  "आग लग[\\p{L}\\p{M}]*|aag lag\\p{L}*|(?:घर|मकान|किचन|रसोई|दुकान|कमरा|पर्दा|तार|वायर|वायरिंग|सॉकेट|बोर्ड|सब कुछ|कुछ)(?: [\\p{L}\\p{M}]+)? जल रह[\\p{L}\\p{M}]*",
  "ध(?:ु|ू)(?:आँ|आं|आ|ँआ|ंआ)(?: [\\p{L}\\p{M}]+)? (?:निकल|आ|भर|उठ)[\\p{L}\\p{M}]*|जलने की (?:बदबू|गंध|महक|बू|स्मेल)|लपटें|धमाका|विस्फोट",
  "se (?:me |nos |le )?(?:está|esta) (?:quemando|incendiando)|se (?:me |nos )?quema (?:la|el|mi)|hay (?:fuego|un fuego|llamas)|en llamas|(?:hay un )?incendio",
  "(?:hay|sale|echa|saca|veo) (?:mucho )?humo|(?:saliendo|echando|sacando) humo|huele a (?:quemado|humo)|explotó|explosión",
];

const INJURY = [
  // "The radiator needs bleeding" is a job.
  "(?<!(?:needs?|requires?|want|radiators?|brakes?|is|or) )(?<!or is )bleeding(?! (?:out )?(?:the |my |a |all )?(?:radiators?|brakes?|valves?|key|screws?|systems?|lines?|air))",
  `(?:${PERSON})(?:'s| is| are|'re| was| keeps)? (?:badly |still )?bleeding|unconscious|passed out|(?:not|stopped|isn't) breathing|can'?t breathe|(?:badly|seriously) (?:hurt|burned|burnt)|burn(?:ed|t) (?:my|his|her) (?:hand|arm|face|leg|foot|fingers?)|injured|heart attack`,
  `(?:${PERSON})(?:'s| is| isn't) (?:not )?(?:moving|responding|waking up)(?<=(?:not|isn't) (?:moving|responding|waking up))|(?:someone|somebody|he|she)(?:'s| is| got| was)(?: really)? hurt(?! by)`,
  "(?:खून|ख़ून) (?:बह|निकल)[\\p{L}\\p{M}]*|khoon (?:beh|bah|nikal)\\p{L}*|बेहोश|चोट लग[\\p{L}\\p{M}]*|(?:साँस|सांस) नहीं",
  "sangrando|inconsciente|desmayad[oa]|se desmayó|no (?:puede )?respira[r]?|(?:está|estoy|hay|un|una) (?:\\p{L}+ )?herid[oa]s?",
];

const ELECTRIC = [
  "electric(?:al)? shocks?|electrocuted|live wires?|sparking|sparks|power line (?:is |fell |came )?down|downed power line",
  `(?:got|gets?|getting|been|was|were) (?:just |badly )?(?:shocked|zapped) (?:by|from|off|touching|when i touched) (?:the |an |a |my |our |that |this )?(?:\\p{L}+ )?(?:${APPLIANCE})`,
  `(?:a )?shocks? (?:from|off|by) (?:the |an |a |my |our |that |this )?(?:\\p{L}+ )?(?:${APPLIANCE})|(?:${APPLIANCE}) (?:just |has |keeps )?(?:shocked|shocking|gave|giving|gives|zapped|zapping) (?:me|him|her|us|them|my \\p{L}+)(?: an?)?(?: (?:electric )?shocks?)?`,
  "करंट (?:लग|मार)[\\p{L}\\p{M}]*|current (?:lag|maar)\\p{L}*|(?:स्विच|सॉकेट|तार|बोर्ड|बिजली|मशीन|गीज़र|फ्रिज)(?: [\\p{L}\\p{M}]+)? (?:का )?झटका|चिंगारी|चिंगारियाँ|चिंगारियां|शॉर्ट सर्किट",
  "descarga eléctrica|electrocut\\p{L}+|chispas|(?:me |le |nos )?dio (?:una descarga|(?:la |un )?(?:corriente|toque))|un corto ?circuito",
];

const FLOOD = [
  "burst pipes?|(?:pipes?|tank|heater|boiler|hose|main) (?:has |have |just )?(?:burst|exploded)|flood(?:ed|ing)|water(?:'s| is)? (?:everywhere|gushing|pouring|flooding|spraying)|gushing (?:out|water)|ceiling(?:'s| is| has| just)? (?:collaps|cav|fell|coming down)\\p{L}*",
  "पाइप फट[\\p{L}\\p{M}]*|पानी (?:भर|हर जगह|चारों (?:तरफ़|तरफ|ओर))[\\p{L}\\p{M}]*",
  "(?:tubería|caño|tubo) (?:está |se )?(?:rota|roto|reventad[oa]|reventó)|(?:reventó|se rompió) (?:la|una|el|un) (?:tubería|caño)|inundad[oa]|inundación|inundando|agua por tod(?:as partes|os lados)",
];

/** The worst first: gas and fire outrank the rest. */
export const DANGERS: readonly [EmergencyKind, readonly RegExp[]][] = [
  ["gas", GAS.map(global)],
  ["fire", FIRE.map(global)],
  ["injury", INJURY.map(global)],
  ["electric", ELECTRIC.map(global)],
  ["flood", FLOOD.map(global)],
];

function global(words: string): RegExp {
  return wholeWords(words, "gu");
}
