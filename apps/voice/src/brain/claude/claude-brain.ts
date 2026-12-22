import type Anthropic from "@anthropic-ai/sdk";
import type { BusinessProfile, CallRecord } from "@pickup/core";
import type { DailyLimits, Reserve, SpendingFor } from "../../limits/daily.js";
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

  constructor(
    private readonly client: Anthropic,
    private readonly limits: Pick<DailyLimits, "reserveModel">,
  ) {}

  reply(request: ReplyRequest) {
    return streamReply(this.client, request, this.reserveFor(request.channel));
  }

  draftProfile(description: string) {
    return draftWithClaude(this.client, description, this.reserveFor("draft"));
  }

  summarise(profile: BusinessProfile, call: CallRecord) {
    return notesWithClaude(this.client, profile, call, this.reserveFor(call.channel));
  }

  readCallbackReply(plan: CallbackPlan, customerWords: string) {
    return readWithClaude(this.client, plan, customerWords, this.reserveFor(plan.channel));
  }

  private reserveFor(purpose: SpendingFor): Reserve {
    return (usd) => this.limits.reserveModel(usd, purpose);
  }
}
