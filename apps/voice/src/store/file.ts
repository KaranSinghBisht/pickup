import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Business, CallRecord } from "@pickup/core";
import { z } from "zod";
import { MemoryStore } from "./memory.js";

const Saved = z.object({
  businesses: z.record(z.string(), Business),
  calls: z.record(z.string(), CallRecord),
  usage: z.record(
    z.string(),
    z.object({ callSeconds: z.number(), modelUsd: z.number(), callers: z.record(z.string(), z.number()) }),
  ),
});

/**
 * One JSON file on this machine. Writes go to a temporary file first and are
 * renamed into place, one at a time, so a crash never leaves half a file.
 */
export class FileStore extends MemoryStore {
  private queue: Promise<void> = Promise.resolve();
  private queued: Promise<void> | null = null;

  private constructor(private readonly path: string) {
    super();
  }

  static async open(directory: string): Promise<FileStore> {
    await mkdir(directory, { recursive: true });
    const store = new FileStore(join(directory, "pickup.json"));
    await store.load();
    return store;
  }

  private async load() {
    try {
      this.data = Saved.parse(JSON.parse(await readFile(this.path, "utf8")));
    } catch (error) {
      if (isMissingFile(error)) return;
      throw new Error(`Could not read ${this.path}. Move it aside to start fresh.`, { cause: error });
    }
  }

  /** Changes made while a write is waiting are covered by that same write. */
  protected override persist(): Promise<void> {
    if (this.queued) return this.queued;
    const write = this.queue.then(() => {
      this.queued = null;
      return this.write();
    });
    this.queued = write;
    this.queue = write.catch(() => undefined);
    return write;
  }

  private async write() {
    const temporary = `${this.path}.tmp`;
    await writeFile(temporary, JSON.stringify(this.data), { mode: 0o600 });
    await rename(temporary, this.path);
  }
}

function isMissingFile(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}
