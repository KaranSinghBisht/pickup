"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { quiet, SignalsContext, type PhoneSignals } from "./signals";

/** Runs once the page has nothing better to do, so its words and buttons come first. */
function whenIdle(run: () => void): () => void {
  if (typeof window.requestIdleCallback !== "function") {
    const timer = window.setTimeout(run, 200);
    return () => window.clearTimeout(timer);
  }
  const idle = window.requestIdleCallback(run, { timeout: 900 });
  return () => window.cancelIdleCallback(idle);
}

/** Starts the phone on `canvas`. Its code and three.js load here and nowhere else. */
async function begin(root: HTMLElement, canvas: HTMLCanvasElement, signals: PhoneSignals): Promise<() => void> {
  const [{ createStage }, { direct }] = await Promise.all([import("./stage"), import("./director")]);
  const face = getComputedStyle(document.body).fontFamily;
  await Promise.all([`400 20px ${face}`, `650 20px ${face}`, `750 expanded 20px ${face}`].map((font) => document.fonts.load(font, "Pickup ¿é?")));
  const stage = createStage(canvas, face);
  const stop = direct(root, canvas, stage, signals);
  return () => {
    stop();
    stage.dispose();
  };
}

/** Brings the phone up and marks the page: "on" once it's there, "off" where it can't be, which shows still pictures instead. */
function keepRunning(page: HTMLElement, canvas: HTMLCanvasElement, signals: PhoneSignals): () => void {
  let hasLeft = false;
  let stop: (() => void) | null = null;
  const end = () => {
    stop?.();
    stop = null;
    delete page.dataset.phone;
  };
  const giveUp = (reason: unknown) => {
    end();
    if (hasLeft) return;
    page.dataset.phone = "off";
    if (reason instanceof Error) reportError(reason);
  };
  const lost = () => giveUp("The browser took the picture away");
  const cancel = whenIdle(() => {
    begin(page, canvas, signals).then((stopIt) => {
      stop = stopIt;
      if (hasLeft) end();
      else page.dataset.phone = "on";
    }).catch(giveUp);
  });
  canvas.addEventListener("webglcontextlost", lost);
  return () => {
    hasLeft = true;
    cancel();
    canvas.removeEventListener("webglcontextlost", lost);
    end();
  };
}

/**
 * The homepage's phone: one 3D phone, drawn over the whole window, that goes down the page with the reader.
 * The parts of the page inside say where it stands. It is decoration: what it shows is also on the page, in words.
 */
export function PhoneStage({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const signals = useRef<PhoneSignals>(quiet());

  useEffect(() => {
    if (!root.current || !canvas.current) return;
    return keepRunning(root.current, canvas.current, signals.current);
  }, []);

  return (
    <SignalsContext value={signals}>
      <div ref={root} className="group/phone overflow-x-clip">
        <canvas
          ref={canvas} aria-hidden
          className="pointer-events-none fixed inset-x-0 top-0 z-20 h-lvh w-full opacity-0 transition-opacity duration-500 group-data-[phone=on]/phone:opacity-100"
        />
        {children}
      </div>
    </SignalsContext>
  );
}
