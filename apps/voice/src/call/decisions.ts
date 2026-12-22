import type { Business, CallRecord, Decision, DecisionRequest } from "@pickup/core";
import { AppError, describeError, notFound } from "../errors.js";
import type { Store } from "../store/store.js";
import type { Log } from "./session.js";

/** Phones a customer back. Null when no phone line is connected. */
export type CallBack = (business: Business, call: DecidedCall) => Promise<void>;
export type DecidedCall = CallRecord & { decision: Decision };

const refuse = (code: string, message: string) => new AppError(code, 409, message);

export function requireDecided(call: CallRecord): DecidedCall {
  const { decision } = call;
  if (!decision) throw refuse("no_decision", "Decide on this call first.");
  if (decision.status === "calling") throw refuse("already_calling", "This customer is being called right now.");
  if (decision.status === "done") throw refuse("already_done", "This customer has already been told.");
  return { ...call, decision };
}

function withDecision(call: CallRecord, request: DecisionRequest, now: Date): DecidedCall {
  if (call.kind !== "inbound") throw refuse("not_a_request", "This call was us phoning the customer back.");
  if (call.status !== "ready") throw refuse("not_ready", "This call is still being written up. Try again in a moment.");
  if (call.decision) requireDecided(call);
  const decision: Decision = {
    ...request,
    decidedAt: now.toISOString(),
    status: "waiting",
    outcome: null,
    customerReply: null,
    callbackCallId: null,
  };
  return { ...call, decision };
}

/** Records what the owner chose, then phones the customer if there's a line and a number. */
export async function decide(
  tools: { store: Store; callBack: CallBack | null; log: Log; now: () => Date },
  business: Business,
  callId: string,
  request: DecisionRequest,
): Promise<CallRecord> {
  const { store, callBack, log, now } = tools;
  if (request.when && Date.parse(request.when) <= now().getTime()) {
    throw new AppError("past_time", 400, "Pick a time that hasn't passed yet.");
  }
  const decided = await store.updateCall(callId, (call) => withDecision(call, request, now()));
  if (!decided?.decision) throw notFound("call");
  if (!callBack || decided.channel !== "phone" || !decided.callerNumber) return decided;
  try {
    await callBack(business, { ...decided, decision: decided.decision });
  } catch (error) {
    log.error({ callId, problem: describeError(error) }, "Phoning the customer back failed");
    await setDecisionStatus(store, callId, "failed");
  }
  return (await store.getCall(callId)) ?? decided;
}

export async function setDecisionStatus(store: Store, callId: string, status: Decision["status"]): Promise<void> {
  await store.updateCall(callId, (call) => ({ ...call, decision: call.decision && { ...call.decision, status } }));
}
