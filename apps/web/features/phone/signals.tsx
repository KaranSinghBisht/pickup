"use client";

import { createContext, useContext, type RefObject } from "react";

/** What the page tells the phone. It is read every frame, so it lives outside React's state. */
export interface PhoneSignals {
  /** Seconds of the example call that have been heard. Null until someone plays it. */
  heard: number | null;
  /** Which of the stopped sentences is picked. */
  stopped: number;
}

export const quiet = (): PhoneSignals => ({ heard: null, stopped: 0 });

export const SignalsContext = createContext<RefObject<PhoneSignals> | null>(null);

/** Tells the phone something. Does nothing on a page without one. */
export function useTellPhone(): (news: Partial<PhoneSignals>) => void {
  const signals = useContext(SignalsContext);
  return (news) => { if (signals) Object.assign(signals.current, news); };
}
