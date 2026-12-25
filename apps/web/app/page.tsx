import type { Health } from "@pickup/core";
import { Opening, Story } from "@/features/landing/scene";
import { CallBack, HearCall, Rules, Start } from "@/features/landing/sections";
import { TopBar } from "@/features/landing/top-bar";
import { PhoneStage } from "@/features/phone/phone-stage";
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
    <PhoneStage>
      <TopBar />
      <main>
        <Opening />
        <Story />
        <HearCall />
        <Rules />
        <CallBack />
      </main>
      <Start health={health} />
    </PhoneStage>
  );
}
