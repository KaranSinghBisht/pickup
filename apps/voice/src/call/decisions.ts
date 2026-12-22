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

function withDecision(call: CallRecord, request: DecisionRequest, now: Date, willPhone: boolean): DecidedCall {
  if (call.kind !== "inbound") throw refuse("not_a_request", "This call was us phoning the customer back.");
  if (call.status !== "ready") throw refuse("not_ready", "This call is still being written up. Try again in a moment.");
  if (call.decision) requireDecided(call);
  const decision: Decision = {
    ...request,
    decidedAt: now.toISOString(),
    // Claimed in the same step that checks nobody else has, so two requests can't both dial.
    status: willPhone ? "calling" : "waiting",
    outcome: null,
    customerReply: null,
    callbackCallId: null,
  };
  return { ...call, decision };
}

/** Ties a decision to the call that is telling the customer, unless another call already is. */
export function claimedBy(callbackCallId: string, channel: CallRecord["channel"]): (call: CallRecord) => CallRecord {
  return (call) => {
    const wasDialled = channel !== "practice" && call.decision?.status === "calling" && !call.decision.callbackCallId;
    const { decision } = wasDialled && call.decision ? { decision: call.decision } : requireDecided(call);
    return { ...call, decision: { ...decision, status: "calling", callbackCallId } };
  };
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
  const canPhone = (call: CallRecord) => callBack !== null && call.channel === "phone" && call.callerNumber !== null;
  const decided = await store.updateCall(callId, (call) => withDecision(call, request, now(), canPhone(call)));
  if (!decided?.decision) throw notFound("call");
  if (!callBack || !canPhone(decided)) return decided;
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
