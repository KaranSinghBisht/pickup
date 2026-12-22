"use client";

import { Button } from "@/features/shell/button";
import { Wordmark } from "@/features/shell/header";

/** Next also offers reset(), but that shows the same failure again without asking the server. */
export default function ErrorPage({ retry }: { error: Error; retry: () => void }) {
  return (
    <main className="mx-auto max-w-4xl px-5 py-10">
      <Wordmark className="text-carbon" />
      <h1 className="wide mt-16 text-title">This page didn't load</h1>
      <p className="mt-3 mb-6 max-w-md text-lg">Pickup's voice server may be restarting. Your messages are safe. Try again in a few seconds.</p>
      <Button onClick={() => retry()}>Try again</Button>
    </main>
  );
}
