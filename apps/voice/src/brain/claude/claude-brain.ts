import type Anthropic from "@anthropic-ai/sdk";
import type { BusinessProfile, CallRecord } from "@pickup/core";
import type { DailyLimits, Reserve } from "../../limits/daily.js";
import type { Brain, CallbackPlan, ReplyRequest } from "../brain.js";
import { readWithClaude } from "./callback.js";
import { draftWithClaude } from "./draft.js";
import { streamReply } from "./live.js";
import { notesWithClaude } from "./notes.js";

/**
 * Claude behind the daily spending cap: every request sets its worst cost aside
 * first. Every method throws on trouble, and callers fall back to the script.
 */
export class ClaudeBrain implements Brain {
  readonly kind = "claude";
  private readonly reserve: Reserve;

  constructor(
    private readonly client: Anthropic,
    limits: Pick<DailyLimits, "reserveModel">,
  ) {
    this.reserve = (usd) => limits.reserveModel(usd);
  }

  reply(request: ReplyRequest) {
    return streamReply(this.client, request, this.reserve);
  }

  draftProfile(description: string) {
    return draftWithClaude(this.client, description, this.reserve);
  }

  summarise(profile: BusinessProfile, call: CallRecord) {
    return notesWithClaude(this.client, profile, call, this.reserve);
  }

  readCallbackReply(plan: CallbackPlan, customerWords: string) {
    return readWithClaude(this.client, plan, customerWords, this.reserve);
  }
}
