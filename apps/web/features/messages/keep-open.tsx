"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Puts the open message in the address, so answering it or a new call arriving doesn't swap it for another one. */
export function KeepOpen({ callId }: { callId: string }) {
  const router = useRouter();
  useEffect(() => { router.replace(`/calls?open=${encodeURIComponent(callId)}`, { scroll: false }); }, [router, callId]);
  return null;
}
