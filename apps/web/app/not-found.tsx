import { ButtonLink } from "@/features/shell/button";
import { AppHeader } from "@/features/shell/header";

export default function NotFound() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-4xl px-5 py-16">
        <h1 className="wide text-title">That isn't here</h1>
        <p className="mt-3 mb-6 max-w-md text-lg">The link may be old, or it belongs to someone else's line.</p>
        <ButtonLink href="/calls">Go to my messages</ButtonLink>
      </main>
    </>
  );
}
