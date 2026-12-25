import type { CallRecord, LanguageCode, RuleFiring, Turn } from "@pickup/core";
import { clock } from "@/lib/format";
import { carriesOn } from "./call-shape";
import { CallStrip } from "./call-strip";
import { RuleNote } from "./rule-note";
import { rulesByTurn } from "./rule-places";

interface SpokenProps {
  turn: Turn;
  name: string;
  startedAt: string;
  ownerLanguage: LanguageCode;
  rules: RuleFiring[];
  /** False when the same side is carrying on, so its name and time aren't repeated. */
  isNewSpeaker: boolean;
}

function Spoken({ turn, name, startedAt, ownerLanguage, rules, isNewSpeaker }: SpokenProps) {
  const isCaller = turn.who === "caller";
  const seconds = Math.max(0, Math.round((Date.parse(turn.at) - Date.parse(startedAt)) / 1000));
  return (
    <li id={turn.id} className={`flex max-w-[92%] scroll-mt-6 flex-col gap-1.5 sm:max-w-[78%] ${isCaller ? "self-start" : "self-end"} ${isNewSpeaker ? "mt-4 first:mt-0" : ""}`}>
      {isNewSpeaker && (
        <p className={`text-sm text-ink-soft ${isCaller ? "" : "text-right"}`}>
          <strong className="font-semibold text-ink">{isCaller ? name : "Pickup"}</strong> at {clock(seconds)}
        </p>
      )}
      {rules.map((firing) => <RuleNote key={`${firing.rule}${firing.at}`} firing={firing} />)}
      <div className={`turn rounded-lg px-4 py-2.5 ${isCaller ? "rounded-tl-none bg-slip-pale" : "rounded-tr-none bg-carbon-pale"}`}>
        <p lang={turn.lang}>{turn.text}</p>
        {turn.translated && <p lang={ownerLanguage} className="mt-1 leading-snug font-medium text-carbon">{turn.translated}</p>}
        {turn.interrupted && <p className="mt-1 text-sm text-ink-soft">{name} talked over the rest</p>}
      </div>
    </li>
  );
}

/** A call written out: both sides in order, with the rules shown where they stepped in. */
export function Conversation({ title, call, name, ownerLanguage }: { title: string; call: CallRecord; name: string; ownerLanguage: LanguageCode }) {
  const places = rulesByTurn(call);
  const isOver = call.status === "ready" || call.status === "failed";
  return (
    <section className="rounded-md bg-white p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="wide text-2xl leading-tight">{title}</h2>
        {isOver && call.transcript.length > 0 && call.rules.length === 0 && <p className="text-sm text-ink-soft">No rule had to step in</p>}
      </div>
      {call.transcript.length === 0 && <p className="text-ink-soft">{isOver ? "Nothing was said." : "Nothing has been said yet."}</p>}
      <CallStrip call={call} name={name} flagged={new Set(places.keys())} />
      <ol className="flex flex-col gap-1.5">
        {call.transcript.map((turn, index) => (
          <Spoken
            key={turn.id} turn={turn} name={name} startedAt={call.startedAt} ownerLanguage={ownerLanguage}
            rules={places.get(turn.id) ?? []} isNewSpeaker={!carriesOn(call.transcript[index - 1], turn)}
          />
        ))}
      </ol>
    </section>
  );
}
