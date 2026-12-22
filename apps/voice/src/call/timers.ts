type Name = "silence" | "ending" | "limit";

/** Named timers that are easy to replace and sure to be cleared. */
export class CallTimers {
  private readonly running = new Map<Name, NodeJS.Timeout>();

  set(name: Name, ms: number, action: () => void): void {
    this.clear(name);
    this.running.set(
      name,
      setTimeout(() => {
        this.running.delete(name);
        action();
      }, ms),
    );
  }

  clear(name: Name): void {
    clearTimeout(this.running.get(name));
    this.running.delete(name);
  }

  clearAll(): void {
    for (const name of [...this.running.keys()]) this.clear(name);
  }
}
