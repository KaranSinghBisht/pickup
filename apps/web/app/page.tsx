import type { Health } from "@pickup/core";
import { Hero } from "@/features/landing/hero";
import { Availability, Finish, Rules, Steps } from "@/features/landing/sections";
import { getHealth, VoiceServerError } from "@/lib/voice-server";

/** The page still works when the voice server is down; it just can't offer the phone line. */
async function healthOrNull(): Promise<Health | null> {
  try {
    return await getHealth();
  } catch (error) {
    if (error instanceof VoiceServerError) return null;
    throw error;
  }
}

export default async function HomePage() {
  const health = await healthOrNull();
  return (
    <main>
      <Hero />
      <Steps />
      <Rules />
      <Finish />
      <Availability health={health} />
    </main>
  );
}
