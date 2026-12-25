import type { CallRecord } from "@pickup/core";

/** What the customer said to the plan, as they said it, with the owner's language under it. */
export function CustomerWords({ call, callback, className = "", soft }: { call: CallRecord; callback: CallRecord | null; className?: string; soft: string }) {
  const reply = call.decision?.customerReply;
  if (!reply) return null;
  const turn = callback?.transcript.find(({ who, text }) => who === "caller" && text === reply);
  return (
    <blockquote className={className}>
      <p lang={turn?.lang ?? call.callerLanguage ?? undefined} className="text-xl leading-snug font-semibold">“{reply}”</p>
      {turn?.translated && <p lang={call.summary?.lang} className={`mt-0.5 ${soft}`}>“{turn.translated}”</p>}
    </blockquote>
  );
}
