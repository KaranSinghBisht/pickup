import type { EarHandlers, Listen } from "./ears";
import { micProblem, openMicrophone } from "./microphone";
import type { PracticeLine, Received } from "./practice-line";

const DROPPED = "Pickup stopped hearing you. Turn the microphone back on, or type instead.";

/** Hears the caller by sending the microphone to the voice server, which works in every browser and any of the line's languages. */
export class ServerEars {
  private handlers: EarHandlers | null = null;
  private closeMic: (() => void) | null = null;
  /** Goes up each time the microphone goes on or off, so a slow permission prompt can't leave it open. */
  private round = 0;

  constructor(private readonly line: () => PracticeLine | null) {}

  readonly listen: Listen = (handlers) => {
    const round = ++this.round;
    this.handlers = handlers;
    openMicrophone((piece) => this.line()?.send(piece))
      .then((close) => {
        if (round !== this.round) return close();
        this.closeMic = close;
        this.line()?.send({ type: "listen", on: true });
      })
      .catch((error: unknown) => { if (round === this.round) this.stop(micProblem(error)); });
    return () => { if (round === this.round) this.stop(null); };
  };

  /** Takes what the server heard. The last words may come just after the microphone goes off. */
  receive(event: Received): void {
    if (event.type === "deaf" && this.closeMic) this.stop(event.failed ? DROPPED : null);
    if (event.type !== "heard") return;
    if (event.final) this.handlers?.onFinal(event.text, event.lang);
    else this.handlers?.onPartial(event.text);
  }

  stop(problem: string | null): void {
    this.round += 1;
    if (this.closeMic) this.line()?.send({ type: "listen", on: false });
    this.closeMic?.();
    this.closeMic = null;
    this.handlers?.onStop(problem);
  }
}
