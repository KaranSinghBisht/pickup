const PROBLEMS: Record<string, string> = {
  NotAllowedError: "The microphone is blocked. Allow it in your browser's address bar, or type instead.",
  NotFoundError: "No microphone was found. Type instead.",
  NotReadableError: "Another app is using the microphone. Close it, or type instead.",
};
export const MIC_FAILED = "The microphone didn't start. Type instead.";

/** Why the microphone wouldn't start, in words for the person using it. */
export const micProblem = (error: unknown): string => (error instanceof DOMException && PROBLEMS[error.name]) || MIC_FAILED;

/**
 * Sends the microphone's sound, piece by piece, until the signal aborts. That turns the
 * microphone off at once, even while it's still starting, because a step here may never finish.
 * The browser takes the agent's own voice out of it, so it doesn't hear itself.
 */
export async function openMicrophone(onSound: (piece: ArrayBuffer) => void, signal: AbortSignal): Promise<void> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
  });
  const context = new AudioContext();
  const close = () => {
    for (const track of stream.getTracks()) track.stop();
    if (context.state !== "closed") void context.close();
  };
  if (signal.aborted) return close();
  signal.addEventListener("abort", close, { once: true });
  try {
    await context.audioWorklet.addModule("/microphone.js");
    const worklet = new AudioWorkletNode(context, "microphone", { numberOfOutputs: 0 });
    worklet.port.onmessage = (message: MessageEvent<ArrayBuffer>) => {
      if (!signal.aborted) onSound(message.data);
    };
    context.createMediaStreamSource(stream).connect(worklet);
    await context.resume();
  } catch (error) {
    close();
    throw error;
  }
}
