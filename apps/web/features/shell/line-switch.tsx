import type { Business } from "@pickup/core";
import Link from "next/link";

interface LineSwitchProps {
  lines: Business[];
  chosen: string;
  /** The page to stay on, such as "/calls". */
  path: string;
}

/** Someone who set up more than one line picks which one to look at. Hidden for everyone else. */
export function LineSwitch({ lines, chosen, path }: LineSwitchProps) {
  if (lines.length < 2) return null;
  return (
    <nav aria-label="Your lines" className="border-b border-rule bg-white px-4 py-2 sm:px-5">
      <ul className="flex flex-wrap gap-1">
        {lines.map(({ id, profile }) => (
          <li key={id}>
            <Link
              href={`${path}?line=${id}`} aria-current={id === chosen ? "true" : undefined}
              className="level inline-flex min-h-11 items-center rounded-md px-3 font-medium text-carbon hover:bg-desk aria-[current=true]:bg-carbon aria-[current=true]:text-white"
            >
              {profile.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** The line named in the address, or the newest one. */
export function chosenLine(lines: Business[], asked?: string | string[]): Business | undefined {
  return lines.find(({ id }) => id === asked) ?? lines[0];
}
