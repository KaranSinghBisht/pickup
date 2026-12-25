import type { CallRecord, RuleFiring, Turn } from "@pickup/core";

const gap = (turn: Turn, firing: RuleFiring) => Math.abs(Date.parse(turn.at) - Date.parse(firing.at));

/** A reply is saved a moment after the rule that changed it. */
const SAVED_WITHIN_MS = 250;

/** The reply a rule changed: the nearest one holding the rule's words, or else the last thing said before it. */
function turnFor(firing: RuleFiring, transcript: Turn[]): Turn | undefined {
  const holders = transcript.filter((turn) => firing.spoken !== "" && turn.who === "agent" && turn.text.includes(firing.spoken));
  const [nearest] = holders.sort((a, b) => gap(a, firing) - gap(b, firing));
  return nearest ?? transcript.findLast((turn) => Date.parse(turn.at) <= Date.parse(firing.at) + SAVED_WITHIN_MS) ?? transcript.at(-1);
}

/** Which rules to show at which turn, by the turn's id. */
export function rulesByTurn({ rules, transcript }: Pick<CallRecord, "rules" | "transcript">): Map<string, RuleFiring[]> {
  const places = new Map<string, RuleFiring[]>();
  for (const firing of rules) {
    const turn = turnFor(firing, transcript);
    if (turn) places.set(turn.id, [...(places.get(turn.id) ?? []), firing]);
  }
  return places;
}
