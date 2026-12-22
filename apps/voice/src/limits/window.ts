/** Counts events per key over a sliding window, in memory. */
export class SlidingWindow {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  /** Records one event, or returns false when the key has used up its share. */
  take(key: string): boolean {
    const cutoff = this.now() - this.windowMs;
    const recent = (this.hits.get(key) ?? []).filter((at) => at > cutoff);
    if (recent.length >= this.max) return false;
    recent.push(this.now());
    this.hits.set(key, recent);
    if (this.hits.size > 5_000) this.sweep(cutoff);
    return true;
  }

  private sweep(cutoff: number) {
    for (const [key, times] of this.hits) {
      if (times.every((at) => at <= cutoff)) this.hits.delete(key);
    }
  }
}
