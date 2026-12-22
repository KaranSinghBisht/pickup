import type { EarHandlers, Listen } from "./ears";
import { micProblem, openMicrophone } from "./microphone";
import type { PracticeLine, Received } from "./practice-line";

const DROPPED = "Pickup stopped hearing you. Turn the microphone back on, or type instead.";

/** Hears the caller by sending the microphone to the voice server, which works in every browser and any of the line's languages. */
export class ServerEars {
  private handlers: EarHandlers | null = null;
  /** The off switch of the microphone that's on or starting. Each has its own, so an old one can't send into a new call. */
  private mic: AbortController | null = null;
  private isListening = false;

  constructor(private readonly line: () => PracticeLine | null) {}

  readonly listen: Listen = (handlers) => {
    this.mic?.abort();
    const mic = new AbortController();
    this.mic = mic;
    this.handlers = handlers;
    openMicrophone((piece) => this.line()?.send(piece), mic.signal)
      .then(() => {
        if (mic.signal.aborted) return;
        this.isListening = true;
        this.line()?.send({ type: "listen", on: true });
      })
      .catch((error: unknown) => { if (!mic.signal.aborted) this.stop(micProblem(error)); });
    return () => { if (this.mic === mic) this.stop(null); };
  };

  /** Takes what the server heard. The last words may come just after the microphone goes off. */
  receive(event: Received): void {
    if (event.type === "deaf" && this.isListening) this.stop(event.failed ? DROPPED : null);
    if (event.type !== "heard") return;
    if (event.final) this.handlers?.onFinal(event.text, event.lang);
    else this.handlers?.onPartial(event.text);
  }

  stop(problem: string | null): void {
    this.mic?.abort();
    this.mic = null;
    if (this.isListening) this.line()?.send({ type: "listen", on: false });
    this.isListening = false;
    this.handlers?.onStop(problem);
  }
}
