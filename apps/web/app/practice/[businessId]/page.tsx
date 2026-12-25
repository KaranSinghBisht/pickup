import { DEMO_BUSINESS_ID } from "@pickup/core";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PracticeCall } from "@/features/practice/practice-call";
import { Steps } from "@/features/setup/steps";
import { AppHeader } from "@/features/shell/header";
import { getBusiness, getCall, getHealth } from "@/lib/voice-server";

export const metadata: Metadata = { title: "Practice call" };

interface PageProps {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<{ callback?: string; setup?: string }>;
}

export default async function PracticePage({ params, searchParams }: PageProps) {
  const [{ businessId }, { callback, setup }] = await Promise.all([params, searchParams]);
  const [business, health, earlier] = await Promise.all([getBusiness(businessId), getHealth(), callback ? getCall(callback) : null]);
  if (!business) notFound();
  const { name, ownerName, languages } = business.profile;
  const isOwner = business.id !== DEMO_BUSINESS_ID;
  const firstLanguage = languages.find((code) => code === earlier?.callerLanguage) ?? languages[0] ?? "en";
  return (
    <div className="flex min-h-dvh flex-col bg-desk max-sm:h-dvh">
      <AppHeader lineId={isOwner ? business.id : undefined} />
      <main className="mx-auto w-full max-w-3xl sm:px-4 sm:py-5 max-sm:flex max-sm:min-h-0 max-sm:flex-1 max-sm:flex-col">
        <h1 className="sr-only">Practice call with {name}</h1>
        {setup && <div className="mb-5 max-sm:m-0 max-sm:px-4 max-sm:py-2.5"><Steps current={2} /></div>}
        <PracticeCall
          businessId={business.id} businessName={name} ownerName={ownerName} languages={languages}
          callbackFor={callback ?? null} firstLanguage={firstLanguage} isOwner={isOwner} hasSpeech={health.speech}
        />
      </main>
    </div>
  );
}
