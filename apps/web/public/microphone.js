/** Turns the microphone into 16-bit mono sound at 16,000 samples a second, in pieces of a tenth of a second. */
const RATE = 16000;
const PIECE = RATE / 10;

class Microphone extends AudioWorkletProcessor {
  constructor() {
    super();
    this.piece = new Int16Array(PIECE);
    this.filled = 0;
    this.sum = 0;
    this.count = 0;
    this.position = 0;
  }

  /** Averages the samples that fall into each slot, so 44,100 and 48,000 both come out at 16,000. */
  process([input]) {
    for (const sample of input?.[0] ?? []) {
      this.sum += sample;
      this.count += 1;
      this.position += RATE / sampleRate;
      if (this.position >= 1) this.keep();
    }
    return true;
  }

  keep() {
    const level = Math.max(-1, Math.min(1, this.sum / this.count));
    this.piece[this.filled] = Math.round(level * 32767);
    this.filled += 1;
    this.sum = 0;
    this.count = 0;
    this.position -= 1;
    if (this.filled < PIECE) return;
    this.port.postMessage(this.piece.buffer, [this.piece.buffer]);
    this.piece = new Int16Array(PIECE);
    this.filled = 0;
  }
}

registerProcessor("microphone", Microphone);
