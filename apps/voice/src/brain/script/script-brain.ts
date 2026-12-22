import { PHRASES, type BusinessProfile, type CallRecord } from "@pickup/core";
import type { Brain, CallbackPlan, ReplyEvent, ReplyRequest } from "../brain.js";
import { tidyEnds } from "../../text.js";
import { answerAside, asideIn } from "./asides.js";
import { readAnswer } from "./callback.js";
import { draftFromSentence } from "./draft.js";
import { hear } from "./heard.js";
import { readIntake } from "./intake.js";
import { LINES } from "./lines.js";
import { writeNotes } from "./notes.js";

interface ScriptedReply {
  text: string;
  ends: boolean;
}

/**
 * Runs a call without any model: asks for each detail in turn and answers
 * questions from the profile. It also takes over when Claude can't answer.
 */
export class ScriptBrain implements Brain {
  readonly kind = "script";

  async *reply(request: ReplyRequest): AsyncIterable<ReplyEvent> {
    const { text, ends } = request.callback ? this.answerOnCallback(request) : this.intakeReply(request);
    yield { type: "text", token: tidyEnds(text) };
    if (ends) yield { type: "end_call" };
  }

  private intakeReply({ profile, history, lang }: ReplyRequest): ScriptedReply {
    const lines = LINES[lang];
    const caller = history.findLast((turn) => turn.who === "caller")?.text ?? "";
    const { answers, next, tookLast } = readIntake(history);
    const aside = asideIn(caller);
    const isAnswered = aside === "other" && tookLast;
    const answer = aside && !isAnswered ? answerAside(aside, { text: caller, history, profile, lang }) : null;
    if (!next || hear(caller).saidGoodbye) {
      return { text: [answer, PHRASES[lang].farewell(profile.ownerName)].filter(Boolean).join(" "), ends: true };
    }
    const opener = answer ?? (answers.job || tookLast ? lines.thanks : null);
    return { text: [opener, lines.ask[next](profile.ownerName)].filter(Boolean).join(" "), ends: false };
  }

  private answerOnCallback({ profile, history, lang }: ReplyRequest): ScriptedReply {
    const caller = history.findLast((turn) => turn.who === "caller")?.text ?? "";
    const aside = asideIn(caller);
    const answer = aside ? answerAside(aside, { text: caller, history, profile, lang }) : null;
    return { text: [answer, LINES[lang].callbackAgain].filter(Boolean).join(" "), ends: false };
  }

  async draftProfile(description: string) {
    return draftFromSentence(description);
  }

  async summarise(profile: BusinessProfile, call: CallRecord) {
    return writeNotes(profile, call);
  }

  async readCallbackReply(plan: CallbackPlan, customerWords: string) {
    return readAnswer(plan.decision, customerWords);
  }
}
