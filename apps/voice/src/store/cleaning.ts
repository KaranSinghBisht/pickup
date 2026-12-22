import type { Log } from "../call/session.js";
import { describeError } from "../errors.js";
import type { Store } from "./store.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_KEPT = 30;

/** Deletes practice businesses nobody has changed or called for 30 days, with their calls. */
export function deleteUntouched(store: Store, now = new Date()): Promise<number> {
  return store.deleteUntouched(new Date(now.getTime() - DAYS_KEPT * DAY_MS));
}

export function cleanDaily(store: Store, log: Log): void {
  const clean = async () => {
    const deleted = await deleteUntouched(store);
    if (deleted > 0) log.info({ deleted }, "Deleted practice businesses nobody used for 30 days");
  };
  const onError = (error: unknown) => log.error({ problem: describeError(error) }, "Deleting unused practice businesses failed");
  setInterval(() => void clean().catch(onError), DAY_MS).unref();
}
