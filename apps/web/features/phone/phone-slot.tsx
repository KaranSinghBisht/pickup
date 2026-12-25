import type { CSSProperties } from "react";
import type { PoseName } from "./pose";

interface PhoneSlotProps {
  name: string;
  /** Which picture in public/landing/phone stands in where the phone can't be drawn. Without one, the place stays empty. */
  still?: PoseName;
  className?: string;
}

/** A box the 3D phone stands in. Dragging on it turns the phone. The still is a background (globals.css), so it's only fetched where it's needed. */
export function PhoneSlot({ name, still, className = "" }: PhoneSlotProps) {
  return (
    <div
      data-phone-slot={name} aria-hidden style={still && ({ "--still": `url("/landing/phone/${still}.webp")` } as CSSProperties)}
      className={`relative touch-pan-y touch-pinch-zoom select-none group-data-[phone=on]/phone:cursor-grab group-data-[phone=on]/phone:active:cursor-grabbing ${className}`}
    />
  );
}
