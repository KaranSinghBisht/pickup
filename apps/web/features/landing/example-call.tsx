"use client";

import { Pause, Play } from "lucide-react";
import { useRef, useState } from "react";
import { Slip } from "@/features/messages/slip";
import { EXAMPLE_FIELDS, EXAMPLE_LENGTH, EXAMPLE_LINES, EXAMPLE_MESSAGE, lineAt } from "./example-lines";

const NAMES = { pickup: "Pickup", rosa: "Rosa" };

function Caption({ index }: { index: number }) {
  const line = EXAMPLE_LINES[index]!;
  return (
    <div className="mt-6 min-h-[20.5rem] sm:min-h-[16rem]">
      <p className={`font-semibold ${line.who === "rosa" ? "text-slip" : "text-white/80"}`}>{NAMES[line.who]}</p>
      <p lang={line.lang} className={`mt-2 text-caption font-semibold ${line.who === "rosa" ? "text-slip" : "text-white"}`}>{line.text}</p>
      {line.english && <p className="mt-3 max-w-xl text-lg text-white/75">{line.english}</p>}
    </div>
  );
}

/** The call as a strip: pink where Rosa talks, white where Pickup does. Pressing a part plays it. */
function Strip({ now, onPick }: { now: number; onPick(seconds: number): void }) {
  return (
    <div className="flex h-11 flex-1 items-center">
      {EXAMPLE_LINES.map((line, index) => {
        const until = EXAMPLE_LINES[index + 1]?.from ?? EXAMPLE_LENGTH;
        const heard = Math.min(1, Math.max(0, (now - line.from) / (line.to - line.from)));
        const colour = line.who === "rosa" ? "bg-slip" : "bg-white";
        return (
          <button
            key={line.from} type="button" onClick={() => onPick(line.from)} style={{ flexGrow: until - line.from }}
            aria-label={`Play from ${NAMES[line.who]}: ${line.english ?? line.text}`}
            className="group flex h-full min-w-6 basis-0 items-center rounded-sm pr-1"
          >
            <span className={`relative h-2 w-full overflow-hidden rounded-full ${line.who === "rosa" ? "bg-slip/30" : "bg-white/30"} group-hover:h-3`}>
              <span className={`absolute inset-0 origin-left ${colour}`} style={{ transform: `scaleX(${heard})` }} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

function WholeCall() {
  return (
    <details className="mt-2 max-w-2xl text-white/85">
      <summary className="inline-flex min-h-11 items-center rounded-md font-semibold underline decoration-white/50 underline-offset-4 hover:decoration-white">Read the whole call</summary>
      <ol className="mt-3 space-y-3">
        {EXAMPLE_LINES.map((line) => (
          <li key={line.from}>
            <strong className="font-semibold text-white">{NAMES[line.who]}: </strong>
            <span lang={line.lang}>{line.text}</span>
            {line.english && <span className="block text-white/75">{line.english}</span>}
          </li>
        ))}
      </ol>
    </details>
  );
}

/** Some browsers ignore a jump made before they know how long the recording is. */
function jumpTo(audio: HTMLAudioElement, seconds: number): void {
  const jump = () => { audio.currentTime = seconds; };
  if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) jump();
  else audio.addEventListener("loadedmetadata", jump, { once: true });
}

function useRecording() {
  const audio = useRef<HTMLAudioElement>(null);
  const [now, setNow] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBroken, setIsBroken] = useState(false);

  async function playFrom(seconds?: number) {
    const player = audio.current;
    if (!player) return;
    setIsBroken(false);
    if (player.error) player.load();
    if (seconds !== undefined) jumpTo(player, seconds);
    setNow(seconds ?? player.currentTime);
    try {
      await player.play();
    } catch (error) {
      // Pressing pause straight away also lands here, and isn't a fault.
      if (error instanceof DOMException && error.name === "AbortError") return;
      player.pause();
      setIsBroken(true);
    }
  }
  const sound = (
    <audio
      ref={audio} src="/landing/example-call.mp3" preload="none"
      onPlay={() => setIsPlaying(true)} onPause={() => setIsPlaying(false)}
      onTimeUpdate={(event) => setNow(event.currentTarget.currentTime)}
    />
  );
  // A recording that failed shows the finished message, as if it had never been started.
  return { sound, now: isBroken ? null : now, isPlaying, isBroken, playFrom, pause: () => audio.current?.pause() };
}

/** Rosa's call, played out loud, while the message Dana will read fills itself in. */
export function ExampleCall() {
  const { sound, now, isPlaying, isBroken, playFrom, pause } = useRecording();
  const isKnown = (at: number) => now === null || now >= at;
  return (
    <div className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-[1.5fr_1fr]">
      <div>
        <div className="flex items-center gap-4">
          <button
            type="button" aria-label={isPlaying ? "Pause the call" : "Play the call"} onClick={() => (isPlaying ? pause() : void playFrom())}
            className="grid size-16 shrink-0 place-items-center rounded-full bg-slip text-carbon transition-colors hover:bg-white"
          >
            {isPlaying ? <Pause aria-hidden className="size-7 fill-current" /> : <Play aria-hidden className="size-7 translate-x-0.5 fill-current" />}
          </button>
          <Strip now={now ?? 0} onPick={(seconds) => void playFrom(seconds)} />
        </div>
        {sound}
        <Caption index={now === null ? 2 : lineAt(now)} />
        {isBroken && <p role="alert" className="mt-3">The recording didn’t play. You can read the call below.</p>}
        <p className="mt-2 text-white/75">From a practice call, shortened. AI voices read both parts.</p>
        <WholeCall />
      </div>
      <Slip
        animate isLarge lang="en" title="While you were out" className="min-h-[19.5rem] w-full max-w-md rotate-1 justify-self-center lg:-mt-16 lg:justify-self-end"
        fields={EXAMPLE_FIELDS.map(({ label, value, at }) => ({ label, value: isKnown(at) ? value : "" }))}
        message={isKnown(EXAMPLE_MESSAGE.at) ? EXAMPLE_MESSAGE.text : ""}
      />
    </div>
  );
}
