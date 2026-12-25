import type { Metadata } from "next";
import { headers } from "next/headers";
import { SetupFlow } from "@/features/setup/setup-flow";
import { AppHeader } from "@/features/shell/header";

export const metadata: Metadata = { title: "Set up your line" };

export default async function SetupPage({ searchParams }: { searchParams: Promise<{ d?: string | string[] }> }) {
  const { d } = await searchParams;
  const description = (Array.isArray(d) ? d[0] : d)?.slice(0, 1200).trim() ?? "";
  // Browsers say where a visit came from. Writing a draft costs money, so another site's link can't start one.
  const startsNow = (await headers()).get("sec-fetch-site") === "same-origin";
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-6xl px-5 py-10"><SetupFlow initialDescription={description} startsNow={startsNow} /></main>
    </>
  );
}
