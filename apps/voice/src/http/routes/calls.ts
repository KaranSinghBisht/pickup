import { CallMeRequest, DecisionRequest, DEMO_BUSINESS_ID, VoiceTokenRequest } from "@pickup/core";
import type { FastifyInstance } from "fastify";
import { decide } from "../../call/decisions.js";
import { AppError, describeError, phoneNotConnected } from "../../errors.js";
import { openBusiness, openCall } from "../access.js";
import { countedVisitor, visitorOf } from "../auth.js";
import type { Services } from "../services.js";
import { visibleCall } from "../visible.js";

type ById = { Params: { id: string } };

export function addCallRoutes(app: FastifyInstance, services: Services): void {
  const { config, store, visitors, line, now } = services;

  app.get<ById>("/api/calls/:id", async (request) => {
    const { call } = await openCall(store, request.params.id, visitorOf(request).ownerId);
    return visibleCall(call);
  });

  app.post<ById>("/api/calls/:id/decision", async (request) => {
    const visitor = countedVisitor(request, config);
    const choice = DecisionRequest.parse(request.body);
    const { business, call } = await openCall(store, request.params.id, visitor.ownerId);
    if (line && call.channel === "phone") visitors.takePhone(visitor);
    else visitors.takeSave(visitor);
    return visibleCall(await decide({ store, callBack: line?.callBack ?? null, log: request.log, now }, business, call.id, choice));
  });

  app.post("/api/voice-token", async (request) => {
    const visitor = countedVisitor(request, config);
    const { businessId } = VoiceTokenRequest.parse(request.body);
    if (!line) throw phoneNotConnected();
    const business = await openBusiness(store, businessId, visitor.ownerId);
    visitors.takePhone(visitor);
    return line.browserToken(business.id, visitor.ownerId);
  });

  app.post("/api/call-me", async (request) => {
    const visitor = countedVisitor(request, config);
    const { number, businessId } = CallMeRequest.parse(request.body);
    // Nobody checks who owns the number, so a stranger may only ever be rung with our own words.
    if (businessId !== DEMO_BUSINESS_ID) throw new AppError("demo_only", 403, "We can only ring you from the demo business. Try yours with a practice call.");
    if (!line) throw phoneNotConnected();
    if (!config.callMe) throw new AppError("call_me_off", 403, "We can't ring you yet. Call the demo line, or try a practice call.");
    const business = await openBusiness(store, businessId, visitor.ownerId);
    visitors.takePhone(visitor);
    try {
      await line.callMe(business, number, visitor.ownerId);
    } catch (error) {
      if (error instanceof AppError) throw error;
      request.log.error({ problem: describeError(error) }, "Twilio didn't place the call");
      throw new AppError("call_failed", 502, "We couldn't place that call. Check the number and try again.");
    }
    return { status: "calling" as const };
  });
}
