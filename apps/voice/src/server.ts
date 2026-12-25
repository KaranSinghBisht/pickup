import Anthropic from "@anthropic-ai/sdk";
import { buildApp } from "./app.js";
import { ClaudeBrain } from "./brain/claude/claude-brain.js";
import { ScriptBrain } from "./brain/script/script-brain.js";
import { recoverCalls } from "./call/recover.js";
import { loadConfig } from "./config.js";
import { describeError } from "./errors.js";
import { DailyLimits } from "./limits/daily.js";
import { Deepgram } from "./speech/deepgram.js";
import { cleanDaily, deleteUntouched } from "./store/cleaning.js";
import { FileStore } from "./store/file.js";
import { seedDemo } from "./store/seed.js";
import { twilioPhone } from "./twilio/phone.js";

/** Query strings carry one-time practice tokens, so only the path is logged. */
const logger = {
  serializers: {
    req: (request: { method: string; url: string }) => ({ method: request.method, path: request.url.split("?")[0] }),
  },
};

async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const store = await FileStore.open(config.dataDir);
  await seedDemo(store, config.twilio?.demoNumber ?? null);
  const limits = new DailyLimits(store, config.caps);
  const backup = new ScriptBrain();
  const brain = config.anthropicApiKey
    ? new ClaudeBrain(new Anthropic({ apiKey: config.anthropicApiKey }), limits)
    : backup;
  const phone = config.twilio ? twilioPhone(config.twilio) : null;
  const speech = config.deepgramApiKey ? new Deepgram(config.deepgramApiKey) : null;
  const app = await buildApp({ config, store, brain, backup, limits, phone, speech, logger });

  const interrupted = await recoverCalls({ store, backup, log: app.log }, config.caps.callSeconds);
  const deleted = await deleteUntouched(store);
  cleanDaily(store, app.log);
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => {
      const stop = (code: number) => process.exit(code);
      app.close().then(() => stop(0), (error: unknown) => {
        app.log.error({ problem: describeError(error) }, "The server didn't stop cleanly");
        stop(1);
      });
    });
  }
  // Without a public address there is nothing outside this machine to answer.
  await app.listen({ port: config.port, host: config.publicUrl ? "0.0.0.0" : "127.0.0.1" });
  app.log.info({ brain: brain.kind, phone: phone !== null, speech: speech !== null, limitsAddresses: config.clientIpHeader !== null, interrupted, deleted }, "Pickup's voice server is ready");
}

await main();
