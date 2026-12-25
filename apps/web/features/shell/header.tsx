import Link from "next/link";

const LINKS = [
  { href: "/calls", label: "Messages" },
  { href: "/business", label: "My business" },
];

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`wide text-2xl leading-none ${className}`}>
      Pickup
    </Link>
  );
}

/** The bar on top of every page the owner works in, with the name of the line it's for. */
export function AppHeader({ current, business }: { current?: string; business?: string }) {
  return (
    <header className="on-carbon bg-carbon text-white">
      <nav aria-label="Main" className="flex h-15 items-center justify-between gap-4 px-4 sm:px-5">
        <div className="flex min-w-0 items-baseline gap-4 pt-1">
          <Wordmark />
          {business && <span className="truncate text-white/85 max-sm:hidden">{business}</span>}
        </div>
        <ul className="flex shrink-0 gap-1">
          {LINKS.map(({ href, label }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={current === href ? "page" : undefined}
                className="level inline-flex min-h-11 items-center rounded-md px-3 font-medium text-white/85 hover:text-white aria-[current=page]:bg-carbon-deep aria-[current=page]:text-white"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
