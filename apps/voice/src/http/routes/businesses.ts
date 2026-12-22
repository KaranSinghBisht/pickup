import { randomUUID } from "node:crypto";
import { DraftRequest, SaveBusiness, type Business, type BusinessProfile, type DraftResponse } from "@pickup/core";
import type { FastifyInstance } from "fastify";
import type { Draft } from "../../brain/brain.js";
import { AppError, describeError } from "../../errors.js";
import { maySeeCall, openBusiness, ownedBusiness } from "../access.js";
import { countedVisitor, visitorOf } from "../auth.js";
import type { Services } from "../services.js";

const MAX_BUSINESSES = 20;
type ById = { Params: { id: string } };

/** Checks what the shape alone can't: that dates and money can be spoken for this business. */
function readProfile(body: unknown): BusinessProfile {
  const { profile } = SaveBusiness.parse(body);
  try {
    new Intl.DateTimeFormat("en", { timeZone: profile.timezone });
    new Intl.NumberFormat("en", { style: "currency", currency: profile.currency });
  } catch {
    throw new AppError("bad_request", 400, "Check the time zone and currency.");
  }
  return profile;
}

async function draft({ brain, backup }: Services, description: string, onProblem: (error: unknown) => void): Promise<DraftResponse> {
  const respond = ({ profile, assumptions }: Draft, kind: DraftResponse["brain"]) => ({ profile, assumptions, brain: kind });
  try {
    return respond(await brain.draftProfile(description), brain.kind);
  } catch (error) {
    if (brain === backup) throw error;
    onProblem(error);
    return respond(await backup.draftProfile(description), backup.kind);
  }
}

export function addBusinessRoutes(app: FastifyInstance, services: Services): void {
  const { config, store, visitors, now } = services;

  app.post("/api/draft", async (request): Promise<DraftResponse> => {
    const { description } = DraftRequest.parse(request.body);
    visitors.takeDraft(countedVisitor(request, config));
    return draft(services, description, (error) =>
      request.log.warn({ problem: describeError(error) }, "The model couldn't draft a profile, so the script did"),
    );
  });

  app.get("/api/businesses", (request) => store.listBusinesses(visitorOf(request).ownerId));

  app.post("/api/businesses", async (request): Promise<Business> => {
    const visitor = countedVisitor(request, config);
    const profile = readProfile(request.body);
    visitors.takeSave(visitor);
    const at = now().toISOString();
    const { ownerId } = visitor;
    const business: Business = { id: randomUUID(), ownerId, profile, phoneNumber: null, createdAt: at, updatedAt: at };
    if (await store.addBusiness(business, MAX_BUSINESSES)) return business;
    throw new AppError("too_many", 409, "You've set up as many businesses as we allow for now.");
  });

  app.get<ById>("/api/businesses/:id", (request) => openBusiness(store, request.params.id, visitorOf(request).ownerId));

  app.put<ById>("/api/businesses/:id", async (request): Promise<Business> => {
    const visitor = countedVisitor(request, config);
    const business = await ownedBusiness(store, request.params.id, visitor.ownerId);
    const updated = { ...business, profile: readProfile(request.body), updatedAt: now().toISOString() };
    visitors.takeSave(visitor);
    await store.saveBusiness(updated);
    return updated;
  });

  app.get<ById>("/api/businesses/:id/calls", async (request) => {
    const { ownerId } = visitorOf(request);
    const business = await openBusiness(store, request.params.id, ownerId);
    return (await store.listCalls(business.id)).filter((call) => maySeeCall(business, call, ownerId));
  });
}
