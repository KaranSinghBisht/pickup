import type { WebSocket } from "ws";
import { describeError } from "../errors.js";
import { SlidingWindow } from "../limits/window.js";
import { parseInbound, type InboundMessage } from "./messages.js";
import type { CallSession, Log } from "./session.js";

type Setup = Extract<InboundMessage, { type: "setup" }>;

const SETUP_WITHIN_MS = 15_000;
const POLICY_VIOLATION = 1008;
const MESSAGES_PER_MINUTE = 240;

/** Connects a socket to a call: the first message opens it, and the socket closing ends it. */
export function bindSocket(socket: WebSocket, open: (setup: Setup) => Promise<CallSession | null>, log: Log, takesSound = false): void {
  const rate = new SlidingWindow(MESSAGES_PER_MINUTE, 60_000);
  let session: Promise<CallSession | null> | null = null;
  const setupTimer = setTimeout(() => socket.close(POLICY_VIOLATION, "No setup message"), SETUP_WITHIN_MS);

  const start = (setup: Setup) => {
    clearTimeout(setupTimer);
    session = open(setup).catch((error: unknown) => {
      log.error({ problem: describeError(error) }, "A call could not start");
      return null;
    });
    void session.then((opened) => {
      if (!opened) socket.close(POLICY_VIOLATION, "Call not found");
    });
  };

  socket.on("message", (data, isBinary) => {
    // Sound from a practice call, which has its own limit.
    if (isBinary && takesSound) return;
    if (!rate.take("messages")) return socket.close(POLICY_VIOLATION, "Too many messages");
    const message = parseInbound(data.toString());
    if (!message) return;
    if (message.type === "setup") {
      if (!session) start(message);
      return;
    }
    void session?.then((opened) => opened?.receive(message));
  });
  socket.on("error", (error) => log.warn({ problem: describeError(error) }, "A call's socket failed"));
  socket.on("close", () => {
    clearTimeout(setupTimer);
    void session?.then((opened) => opened?.close());
  });
}
