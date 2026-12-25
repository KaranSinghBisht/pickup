"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { useTellPhone } from "@/features/phone/signals";
import { EXAMPLE_FIELDS, EXAMPLE_LENGTH, EXAMPLE_LINES, EXAMPLE_MESSAGE, lineAt } from "./example-lines";

const NAMES = { pickup: "Pickup", rosa: "Rosa" };

function Caption({ index }: { index: number }) {
  const line = EXAMPLE_LINES[index]!;
  return (
    <div className="mt-6 min-h-[16rem] group-data-[phone=on]/phone:max-lg:hidden">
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
  return { audio, sound, now: isBroken ? null : now, isPlaying, isBroken, playFrom, pause: () => audio.current?.pause() };
}

/** The recording's own clock moves four times a second. The phone writes the call down as it's heard, so it asks every frame. */
function useWritingPhone(audio: RefObject<HTMLAudioElement | null>, now: number | null, isPlaying: boolean): void {
  const tellPhone = useTellPhone();
  useEffect(() => {
    tellPhone({ heard: now });
    if (!isPlaying) return;
    let asked = 0;
    const follow = () => {
      if (audio.current) tellPhone({ heard: audio.current.currentTime });
      asked = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(asked);
  });
}

/** The message the phone ends on, for people who can't see it. */
function MessageInWords() {
  return (
    <div className="sr-only">
      <h3>The message Dana reads</h3>
      <dl>{EXAMPLE_FIELDS.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <p>{EXAMPLE_MESSAGE.text}</p>
    </div>
  );
}

/** Rosa's call, played out loud, while the phone beside it writes it down and ends on the message Dana reads. */
export function ExampleCall() {
  const { audio, sound, now, isPlaying, isBroken, playFrom, pause } = useRecording();
  useWritingPhone(audio, now, isPlaying);
  return (
    <div>
      <div className="flex max-w-2xl items-center gap-4">
        <button
          type="button" aria-label={isPlaying ? "Pause the call" : "Play the call"} onClick={() => (isPlaying ? pause() : void playFrom())}
          className="grid size-20 shrink-0 place-items-center rounded-full bg-slip text-carbon transition-colors hover:bg-white"
        >
          {isPlaying ? <Pause aria-hidden className="size-8 fill-current" /> : <Play aria-hidden className="size-8 translate-x-0.5 fill-current" />}
        </button>
        <Strip now={now ?? 0} onPick={(seconds) => void playFrom(seconds)} />
      </div>
      {sound}
      <Caption index={now === null ? 2 : lineAt(now)} />
      {isBroken && <p role="alert" className="mt-3">The recording didn’t play. You can read the call below.</p>}
      <p className="mt-2 text-white/75">From a practice call, shortened. AI voices read both parts.</p>
      <WholeCall />
      <MessageInWords />
    </div>
  );
}
