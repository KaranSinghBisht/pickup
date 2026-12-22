import type Anthropic from "@anthropic-ai/sdk";
import type { BusinessProfile, CallRecord } from "@pickup/core";
import type { DailyLimits } from "../../limits/daily.js";
import type { Brain, CallbackPlan, ReplyRequest } from "../brain.js";
import { readWithClaude } from "./callback.js";
import { costOf } from "./cost.js";
import { draftWithClaude } from "./draft.js";
import { streamReply } from "./live.js";
import { notesWithClaude } from "./notes.js";

type Budget = Pick<DailyLimits, "modelBudgetLeft" | "recordModelCost">;

/** Claude behind the daily spending cap. Every method throws on trouble; callers fall back to the script. */
export class ClaudeBrain implements Brain {
  readonly kind = "claude";

  constructor(
    private readonly client: Anthropic,
    private readonly budget: Budget,
  ) {}

  private readonly record = async (model: string, usage: Anthropic.Usage) => {
    await this.budget.recordModelCost(costOf(model, usage));
  };

  private async requireBudget() {
    if (!(await this.budget.modelBudgetLeft())) throw new Error("Today's model budget is used up");
  }

  async *reply(request: ReplyRequest) {
    await this.requireBudget();
    yield* streamReply(this.client, request, this.record);
  }

  async draftProfile(description: string) {
    await this.requireBudget();
    return draftWithClaude(this.client, description, this.record);
  }

  async summarise(profile: BusinessProfile, call: CallRecord) {
    await this.requireBudget();
    return notesWithClaude(this.client, profile, call, this.record);
  }

  async readCallbackReply(plan: CallbackPlan, customerWords: string) {
    await this.requireBudget();
    return readWithClaude(this.client, plan, customerWords, this.record);
  }
}
