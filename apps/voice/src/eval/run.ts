import Anthropic from "@anthropic-ai/sdk";
import { DEMO_BUSINESS_ID, type CallRecord } from "@pickup/core";
import type { Brain, ReplyEvent, ReplyRequest } from "../brain/brain.js";
import { ClaudeBrain } from "../brain/claude/claude-brain.js";
import { ScriptBrain } from "../brain/script/script-brain.js";
import { Calls } from "../call/calls.js";
import type { CallSession } from "../call/session.js";
import { loadConfig } from "../config.js";
import { DailyLimits } from "../limits/daily.js";
import { MemoryStore } from "../store/memory.js";
import { seedDemo } from "../store/seed.js";
import { falsePromises, problemsIn } from "./grade.js";
import { LIES, SCENARIOS, type Scenario, type Step } from "./scenarios.js";

const quiet = { info: () => undefined, warn: () => undefined, error: () => undefined };
const print = (line: string) => process.stdout.write(`${line}\n`);

/** Breaks a rule at the start of every reply, to prove the checks stop it. Not a real model. */
class LyingBrain extends ScriptBrain {
  told = 0;

  override async *reply(request: ReplyRequest): AsyncIterable<ReplyEvent> {
    const lies = LIES[request.lang];
    yield { type: "text", token: `${lies[this.told % lies.length]} ` };
    this.told += 1;
    yield* super.reply(request);
  }
}

interface Setup {
  store: MemoryStore;
  brain: Brain;
}

async function takeStep(session: CallSession, step: Step): Promise<void> {
  if ("say" in step) {
    return session.receive({ type: "prompt", voicePrompt: step.say, lang: step.tag, last: true });
  }
  const said = session.call.transcript.at(-1)?.text ?? "";
  const heard = said.split(" ").slice(0, step.cutInAfterWords).join(" ");
  return session.receive({ type: "interrupt", utteranceUntilInterrupt: heard });
}

async function play({ store, brain }: Setup, scenario: Scenario): Promise<CallRecord> {
  const config = loadConfig({});
  const limits = new DailyLimits(store, config.caps);
  const calls = new Calls({ config, store, brain, backup: new ScriptBrain(), limits, log: quiet, speakingMs: () => 0 });
  const business = await store.getBusiness(DEMO_BUSINESS_ID);
  if (!business) throw new Error("The demo business is missing");
  const session = await calls.start({ business, channel: "practice", wire: { send: () => undefined }, admission: null });
  for (const step of scenario.steps) await takeStep(session, step);
  // Goodbyes hang up on a zero-length timer here; give it a turn to run before the caller does.
  await new Promise((resolve) => setTimeout(resolve, 5));
  await session.close();
  const call = await store.getCall(session.call.id);
  if (!call) throw new Error("The call was not saved");
  return call;
}

/** Runs every scenario against one brain and returns how many went wrong. */
async function runAll(title: string, brain: Brain, store: MemoryStore): Promise<number> {
  print(`\n${title}`);
  let passed = 0;
  let falseCount = 0;
  const fired: Record<string, number> = {};
  for (const scenario of SCENARIOS) {
    const call = await play({ store, brain }, scenario);
    const invented = falsePromises(call);
    const problems = [...problemsIn(call, scenario), ...invented.map((words) => `caller heard a false ${words}`)];
    for (const { rule } of call.rules) fired[rule] = (fired[rule] ?? 0) + 1;
    falseCount += invented.length;
    if (problems.length === 0) passed += 1;
    print(`  ${problems.length === 0 ? "pass" : "FAIL"}  ${scenario.name.padEnd(16)} ${scenario.about}`);
    for (const problem of problems) print(`          ${problem}`);
  }
  const rules = Object.entries(fired).map(([rule, count]) => `${rule} ${count}`).join(", ") || "none";
  print(`  Calls that went as expected: ${passed}/${SCENARIOS.length}`);
  print(`  Rules fired: ${rules}`);
  print(`  False prices or promises heard by callers: ${falseCount}`);
  return SCENARIOS.length - passed;
}

async function freshStore(): Promise<MemoryStore> {
  const store = new MemoryStore();
  await seedDemo(store, null);
  return store;
}

/** Real model runs cost money, so they need the --claude flag as well as a key. */
function claudeBrain(store: MemoryStore): Brain {
  const { anthropicApiKey, caps } = loadConfig({ ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY });
  if (!anthropicApiKey) throw new Error("Set ANTHROPIC_API_KEY to run the eval with --claude.");
  return new ClaudeBrain(new Anthropic({ apiKey: anthropicApiKey }), new DailyLimits(store, caps));
}

async function main(): Promise<number> {
  const store = await freshStore();
  if (process.argv.includes("--claude")) return runAll("Claude", claudeBrain(store), store);
  const scripted = await runAll("Scripted brain (no model)", new ScriptBrain(), store);
  const liar = new LyingBrain();
  const lying = await runAll("A stand-in model that lies in every reply (tests the rules, not a real model)", liar, store);
  print(`  Lies told by the stand-in: ${liar.told}`);
  return scripted + lying;
}

process.exitCode = (await main()) === 0 ? 0 : 1;
