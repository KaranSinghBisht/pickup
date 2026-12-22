import { randomBytes } from "node:crypto";

interface Entry<T> {
  value: T;
  expiresAt: number;
}

/** Unguessable tokens that work once and expire. Held in memory, so a restart cancels them. */
export class OneTimeTokens<T> {
  private readonly entries = new Map<string, Entry<T>>();

  constructor(
    private readonly lifetimeMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  issue(value: T): string {
    this.dropExpired();
    const token = randomBytes(24).toString("hex");
    this.entries.set(token, { value, expiresAt: this.now() + this.lifetimeMs });
    return token;
  }

  take(token: string): T | null {
    const entry = this.entries.get(token);
    this.entries.delete(token);
    return entry && entry.expiresAt > this.now() ? entry.value : null;
  }

  /** Looks without using the token up. */
  peek(token: string): T | null {
    const entry = this.entries.get(token);
    return entry && entry.expiresAt > this.now() ? entry.value : null;
  }

  private dropExpired() {
    for (const [token, entry] of this.entries) if (entry.expiresAt <= this.now()) this.entries.delete(token);
  }
}
