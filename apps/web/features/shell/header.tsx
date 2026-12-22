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

export function AppHeader({ current }: { current?: string }) {
  return (
    <header className="border-b border-rule bg-white">
      <nav aria-label="Main" className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
        <Wordmark className="text-carbon" />
        <ul className="flex gap-1 sm:gap-3">
          {LINKS.map(({ href, label }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={current === href ? "page" : undefined}
                className="inline-flex min-h-11 items-center rounded-md px-3 font-medium text-ink-soft hover:text-ink aria-[current=page]:bg-desk aria-[current=page]:text-ink"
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
