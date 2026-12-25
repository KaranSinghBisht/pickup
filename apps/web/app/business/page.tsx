import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EditBusiness } from "@/features/setup/edit-business";
import { ButtonLink } from "@/features/shell/button";
import { AppHeader } from "@/features/shell/header";
import { chosenLine, LineSwitch } from "@/features/shell/line-switch";
import { listBusinesses } from "@/lib/voice-server";

export const metadata: Metadata = { title: "My business" };

export default async function BusinessPage({ searchParams }: { searchParams: Promise<{ line?: string | string[] }> }) {
  const [lines, { line }] = await Promise.all([listBusinesses(), searchParams]);
  const business = chosenLine(lines, line);
  if (!business) redirect("/setup");
  return (
    <>
      <AppHeader current="/business" lineId={business.id} />
      <LineSwitch lines={lines} chosen={business.id} path="/business" />
      <main className="mx-auto max-w-6xl px-5 py-10">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
          <h1 className="wide text-title">My business</h1>
          <ButtonLink tone="answer" href={`/practice/${business.id}`}>Try a call</ButtonLink>
        </div>
        <EditBusiness key={business.id} business={business} />
        <p className="mt-10 max-w-xl text-ink-soft">
          There are no accounts yet, so only this browser can open your line. If nobody changes or calls it for 30 days, it's deleted along with its messages.
        </p>
      </main>
    </>
  );
}
