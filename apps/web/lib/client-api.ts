import {
  ApiError, Business, CallMeResponse, CallRecord, DraftResponse, PracticeSession,
  type BusinessProfile, type DecisionRequest,
} from "@pickup/core";
import type { z } from "zod";

async function send<T>(method: string, path: string, schema: z.ZodType<T>, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error("You seem to be offline. Check your connection and try again.");
  }
  const data: unknown = await response.json().catch(() => null);
  if (response.ok) return schema.parse(data);
  const problem = ApiError.safeParse(data);
  throw new Error(problem.success ? problem.data.error.message : "That didn't work. Try again.");
}

export const draftProfile = (description: string) => send("POST", "draft", DraftResponse, { description });
export const createBusiness = (profile: BusinessProfile) => send("POST", "businesses", Business, { profile });
export const updateBusiness = (id: string, profile: BusinessProfile) =>
  send("PUT", `businesses/${id}`, Business, { profile });
export const fetchCall = (id: string) => send("GET", `calls/${id}`, CallRecord);
export const decide = (callId: string, decision: DecisionRequest) =>
  send("POST", `calls/${callId}/decision`, CallRecord, decision);
export const startPractice = (businessId: string, callbackFor: string | null) =>
  send("POST", "practice", PracticeSession, { businessId, callbackFor });
export const requestCall = (number: string) => send("POST", "call-me", CallMeResponse, { number });

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "That didn't work. Try again.";
}
