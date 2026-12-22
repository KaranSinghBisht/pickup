import { PracticeEvent } from "@pickup/core";
import type { z } from "zod";

export type Received = z.output<typeof PracticeEvent>;

interface LineHandlers {
  onOpen(): void;
  /** The sound is still on its way when a voiced sentence arrives. Null when the server isn't speaking it. */
  onEvent(event: Received, sound: Promise<ArrayBuffer | null> | null): void;
  onClose(code: number): void;
}

/** The connection to the voice server for one practice call. */
export class PracticeLine {
  private readonly socket: WebSocket;
  /** Sentences whose sound hasn't come yet. It arrives in the same order. */
  private awaited: ((sound: ArrayBuffer | null) => void)[] = [];

  constructor(url: string, private readonly handlers: LineHandlers) {
    this.socket = new WebSocket(url);
    this.socket.binaryType = "arraybuffer";
    this.socket.onopen = () => handlers.onOpen();
    this.socket.onmessage = ({ data }: MessageEvent<string | ArrayBuffer>) => {
      if (typeof data === "string") this.read(data);
      else this.awaited.shift()?.(data);
    };
    this.socket.onclose = ({ code }) => {
      for (const settle of this.awaited.splice(0)) settle(null);
      handlers.onClose(code);
    };
  }

  send(message: object | ArrayBuffer): void {
    if (this.socket.readyState !== WebSocket.OPEN) return;
    this.socket.send(message instanceof ArrayBuffer ? message : JSON.stringify(message));
  }

  hangUp(): void {
    this.socket.close(1000);
  }

  private read(frame: string): void {
    const parsed = PracticeEvent.safeParse(JSON.parse(frame));
    if (!parsed.success) return;
    const event = parsed.data;
    const isVoiced = event.type === "text" && event.voiced;
    this.handlers.onEvent(event, isVoiced ? new Promise((settle) => this.awaited.push(settle)) : null);
  }
}
