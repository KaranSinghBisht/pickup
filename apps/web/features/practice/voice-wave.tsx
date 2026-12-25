export type Turn = "pickup" | "caller" | "thinking";

const LABELS: Record<Turn, string> = { pickup: "Pickup is talking", caller: "Your turn to talk", thinking: "One moment" };
const BARS = Array.from({ length: 33 }, (_, index) => index);

/** Bars are tallest in the middle, like a voice on a meter. */
const reach = (bar: number) => 0.3 + 0.7 * Math.cos(((bar - 16) / 16) * 1.35) ** 2;

/** Whose turn it is on the call. It moves only while Pickup talks. */
export function VoiceWave({ turn }: { turn: Turn }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 pt-3 pb-4">
      <div aria-hidden className={`flex h-16 items-center gap-1.5 sm:gap-2 ${turn === "pickup" ? "speaking" : ""}`}>
        {BARS.map((bar) => (
          <span
            key={bar} className={`w-1 origin-center rounded-full ${turn === "pickup" ? "bg-white" : "bg-slip"}`}
            style={{ "--bar": (bar * 5) % 7, height: `${reach(bar) * 100}%`, transform: "scaleY(0.12)" } as React.CSSProperties}
          />
        ))}
      </div>
      <p className="text-white/85">{LABELS[turn]}</p>
    </div>
  );
}
