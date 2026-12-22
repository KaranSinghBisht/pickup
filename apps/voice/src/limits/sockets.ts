import type { WebSocket } from "ws";

const POLICY_VIOLATION = 1008;
/** Long enough for the page to be told why. */
const CUT_AFTER_MS = 1_000;
/** A practice call sends about 600 pieces of sound a minute, and a few words. */
const FRAMES_PER_MINUTE = 1_500;

/**
 * Ends a line that broke a rule. After a plain close() everything the other
 * side sends is still read, and a flood of tiny frames then stops the whole server.
 */
export function cutOff(socket: WebSocket, reason: string): void {
  if (socket.isPaused) return;
  socket.close(POLICY_VIOLATION, reason);
  socket.pause();
  setTimeout(() => socket.terminate(), CUT_AFTER_MS).unref();
}

/**
 * The limit on every line, whatever it's for. It counts pings, and it keeps
 * counting on a line that was refused or has ended.
 */
export function limitFrames(socket: WebSocket): void {
  let frames = 0;
  let since = Date.now();
  const count = () => {
    const now = Date.now();
    if (now - since >= 60_000) [frames, since] = [0, now];
    frames += 1;
    if (frames > FRAMES_PER_MINUTE) cutOff(socket, "Too much at once");
  };
  socket.on("message", count).on("ping", count).on("pong", count);
}
