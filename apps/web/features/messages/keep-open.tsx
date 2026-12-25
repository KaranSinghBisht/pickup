"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Puts the open message in the address, so answering it or a new call arriving doesn't swap it for another one. */
export function KeepOpen({ callId, lineId }: { callId: string; lineId: string }) {
  const router = useRouter();
  useEffect(() => { router.replace(`/calls?line=${encodeURIComponent(lineId)}&open=${encodeURIComponent(callId)}`, { scroll: false }); }, [router, callId, lineId]);
  return null;
}
