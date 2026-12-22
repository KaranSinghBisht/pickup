import { DEMO_BUSINESS_ID } from "@pickup/core";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PracticeCall } from "@/features/practice/practice-call";
import { Steps } from "@/features/setup/steps";
import { AppHeader } from "@/features/shell/header";
import { getBusiness, getHealth } from "@/lib/voice-server";

export const metadata: Metadata = { title: "Practice call" };

interface PageProps {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<{ callback?: string; setup?: string }>;
}

export default async function PracticePage({ params, searchParams }: PageProps) {
  const [{ businessId }, { callback, setup }] = await Promise.all([params, searchParams]);
  const [business, health] = await Promise.all([getBusiness(businessId), getHealth()]);
  if (!business) notFound();
  const { name, ownerName, languages } = business.profile;
  return (
    <div className="min-h-dvh bg-desk">
      <AppHeader />
      <main className="mx-auto max-w-2xl px-4 py-5">
        <h1 className="sr-only">Practice call with {name}</h1>
        {setup && <div className="mb-5"><Steps current={2} /></div>}
        <PracticeCall
          businessId={business.id} businessName={name} ownerName={ownerName} languages={languages}
          callbackFor={callback ?? null} isOwner={business.id !== DEMO_BUSINESS_ID} hasSpeech={health.speech}
        />
      </main>
    </div>
  );
}
