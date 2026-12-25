import type { CallRecord } from "@pickup/core";
import { clock } from "@/lib/format";
import { callShape, type TurnShape } from "./call-shape";

const LANE = 38;

function TurnMarks({ shape, name, wordWidth }: { shape: TurnShape; name: string; wordWidth: number }) {
  // Narrow enough to stay apart on a long call, wide enough to see on a short one.
  const width = `clamp(1.5px, ${wordWidth * 0.65}%, 4px)`;
  const isCaller = shape.turn.who === "caller";
  return (
    <a href={`#${shape.turn.id}`} tabIndex={-1} aria-label={`${isCaller ? name : "Pickup"} at ${clock(shape.second)}`}>
      {shape.marks.map(({ x, size }, index) => {
        const height = 5 + size * (LANE - 7);
        return (
          <rect
            key={index} x={`${x}%`} height={height} rx={1.25}
            y={isCaller ? LANE - 1 - height : LANE + 1}
            style={{ width }} className={isCaller ? "fill-slip-line" : "fill-carbon"}
          />
        );
      })}
    </a>
  );
}

/** The shape of the call: the caller above the line, Pickup below it, and a flag where a rule stepped in. */
export function CallStrip({ call, name, flagged }: { call: CallRecord; name: string; flagged: ReadonlySet<string> }) {
  const shape = callShape(call);
  if (!shape) return null;
  const flags = shape.turns.filter(({ turn }) => flagged.has(turn.id));
  return (
    <figure className="mb-7">
      <div className="relative pt-3">
        {flags.map(({ turn, marks }) => (
          <span key={turn.id} aria-hidden className="absolute top-0 bottom-0 w-0.5 bg-urgent" style={{ left: `${marks[0]?.x ?? 0}%` }}>
            <span className="absolute top-0 left-0 h-3 w-4 bg-urgent [clip-path:polygon(0_0,100%_50%,0_100%)]" />
          </span>
        ))}
        <svg role="group" aria-label="Who spoke when" width="100%" height={LANE * 2} className="block overflow-visible">
          <line x1="0" x2="100%" y1={LANE} y2={LANE} className="stroke-rule" />
          {shape.turns.map((turn) => <TurnMarks key={turn.turn.id} shape={turn} name={name} wordWidth={shape.wordWidth} />)}
        </svg>
      </div>
      <figcaption className="mt-2 flex flex-wrap justify-between gap-x-5 text-sm text-ink-soft">
        <span className="flex flex-wrap gap-x-4">
          <span><span aria-hidden className="mr-1.5 inline-block h-3 w-1 rounded-full bg-slip-line" />{name}</span>
          <span><span aria-hidden className="mr-1.5 inline-block h-3 w-1 rounded-full bg-carbon" />Pickup</span>
          {flags.length > 0 && <span><span aria-hidden className="mr-1.5 inline-block h-3 w-1 bg-urgent" />A rule stepped in</span>}
        </span>
        <span>One mark for each word{call.endedAt && `, ${clock(shape.seconds)} in all`}</span>
      </figcaption>
    </figure>
  );
}
