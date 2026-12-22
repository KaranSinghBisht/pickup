import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";

export function Problem({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-md bg-slip-pale px-4 py-3 font-medium text-urgent">
      <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
