import { formatPrice, LANGUAGES, openingLines, PHRASES, type BusinessProfile } from "@pickup/core";
import type { ReactNode } from "react";

function Part({ title, children }: { title: string; children: ReactNode }) {
  return <section className="mt-6"><h3 className="mb-2 text-white/75">{title}</h3>{children}</section>;
}

/** What this line will say, taken from the same lines and prices the calls use. */
export function CallPreview({ profile, isExample = false }: { profile: BusinessProfile; isExample?: boolean }) {
  const first = profile.languages[0] ?? "en";
  const owner = profile.ownerName.trim() || "the owner";
  const named = { ...profile, name: profile.name.trim() || "your business", ownerName: owner };
  const priced = profile.services.filter((service) => service.name.trim() && service.price !== null);
  const questions = profile.questions.filter((question) => question.trim());
  return (
    <aside aria-label="What callers hear" className="rounded-lg bg-carbon p-6 text-white lg:sticky lg:top-6">
      <h2 className="text-xl font-semibold">{isExample ? "What Dana's callers hear" : "What your callers hear"}</h2>
      <Part title="First words">
        <ul className="space-y-2">
          {openingLines(named).map((line) => (
            <li key={line.lang} lang={line.lang} className="rounded-md rounded-tl-none bg-white px-4 py-2.5 text-ink">{line.text}</li>
          ))}
        </ul>
      </Part>
      <Part title="Prices it can say">
        {priced.length > 0 ? (
          <ul>
            {priced.map((service, index) => (
              <li key={index} className="flex justify-between gap-4">
                <span>{service.name}</span>
                <span className="font-semibold">{formatPrice(service.price ?? 0, profile.currency, LANGUAGES[first].locale)} {service.priceNote}</span>
              </li>
            ))}
          </ul>
        ) : <p>None yet.</p>}
        <p className="mt-2">Anything else: <q lang={first}>{PHRASES[first].priceDeferral(owner)}</q></p>
      </Part>
      {questions.length > 0 && (
        <Part title="What it finds out">
          <ul className="list-disc pl-5">{questions.map((question, index) => <li key={index}>{question}</li>)}</ul>
        </Part>
      )}
    </aside>
  );
}
