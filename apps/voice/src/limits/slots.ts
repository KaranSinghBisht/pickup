/** Limits how many things run at the same time, for each key and in total. */
export class Slots {
  private readonly taken = new Map<string, number>();
  private total = 0;

  constructor(
    private readonly perKey: number,
    private readonly overall: number,
  ) {}

  hasRoom(key: string): boolean {
    return this.total < this.overall && (this.taken.get(key) ?? 0) < this.perKey;
  }

  /** Takes a place and returns the way to give it back, or null when there's none left. */
  take(key: string): (() => void) | null {
    if (!this.hasRoom(key)) return null;
    this.change(key, 1);
    let isTaken = true;
    return () => {
      if (isTaken) this.change(key, -1);
      isTaken = false;
    };
  }

  private change(key: string, by: 1 | -1): void {
    const count = (this.taken.get(key) ?? 0) + by;
    this.total += by;
    if (count > 0) this.taken.set(key, count);
    else this.taken.delete(key);
  }
}
