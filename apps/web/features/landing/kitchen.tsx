"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { pictureUrl, TALL, WIDE } from "./kitchen-frames";
import { playKitchen } from "./kitchen-player";

const UPRIGHT = "(max-aspect-ratio: 4/5)";

/** Some browsers say when a visitor has asked to save data. */
function savesData(): boolean {
  return "connection" in navigator && (navigator.connection as { saveData?: boolean } | undefined)?.saveData === true;
}

/** A pinned picture of Dana's kitchen. Scrolling past the words on top of it moves the camera to the phone. */
export function Kitchen({ children }: { children: ReactNode }) {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [isDrawn, setIsDrawn] = useState(false);

  useEffect(() => {
    const upright = window.matchMedia(UPRIGHT);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stop = () => {};
    function start() {
      stop();
      if (!canvas.current || !section.current) return;
      stop = playKitchen({
        canvas: canvas.current, section: section.current, set: upright.matches ? TALL : WIDE,
        stillsOnly: calm.matches || savesData(), onPicture: () => setIsDrawn(true),
      });
    }
    start();
    upright.addEventListener("change", start);
    calm.addEventListener("change", start);
    return () => {
      stop();
      upright.removeEventListener("change", start);
      calm.removeEventListener("change", start);
    };
  }, []);

  return (
    <section ref={section} aria-label="How a call goes">
      <div className="sticky top-0 h-lvh overflow-hidden bg-desk">
        <picture>
          <source media={UPRIGHT} srcSet={pictureUrl(TALL, 0)} />
          <img
            src={pictureUrl(WIDE, 0)} fetchPriority="high"
            alt="A sunny kitchen. Dana lies under the sink with both hands on a pipe, while a phone rings against a red toolbox."
            className="absolute inset-0 size-full object-cover object-[55%_50%] tall:object-center"
          />
        </picture>
        <canvas ref={canvas} aria-hidden className={`absolute inset-0 size-full ${isDrawn ? "" : "invisible"}`} />
      </div>
      <div className="relative -mt-[100lvh]">{children}</div>
    </section>
  );
}
