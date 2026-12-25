import { randomUUID } from "node:crypto";
import { DraftRequest, SaveBusiness, type Business, type BusinessProfile, type DraftResponse } from "@pickup/core";
import type { FastifyInstance } from "fastify";
import type { Draft } from "../../brain/brain.js";
import { AppError, describeError } from "../../errors.js";
import { maySeeCall, openBusiness, ownedBusiness } from "../access.js";
import { countedVisitor, visitorOf } from "../auth.js";
import type { Services } from "../services.js";
import { visibleBusiness, visibleCall } from "../visible.js";

const MOST_BUSINESSES = { perOwner: 20, overall: 1_000 };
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

  app.get("/api/businesses", async (request) => (await store.listBusinesses(visitorOf(request).ownerId)).map(visibleBusiness));

  app.post("/api/businesses", async (request): Promise<Business> => {
    const visitor = countedVisitor(request, config);
    const profile = readProfile(request.body);
    visitors.takeNewBusiness(visitor);
    const at = now().toISOString();
    const { ownerId } = visitor;
    const business: Business = { id: randomUUID(), ownerId, profile, phoneNumber: null, createdAt: at, updatedAt: at };
    const result = await store.addBusiness(business, MOST_BUSINESSES);
    if (result === "added") return visibleBusiness(business);
    if (result === "owner_full") throw new AppError("too_many", 409, "You've set up as many businesses as we allow for now.");
    request.log.warn({ most: MOST_BUSINESSES.overall }, "No room for another business");
    throw new AppError("store_full", 503, "We can't take on new businesses right now. You can still try the demo line.");
  });

  app.get<ById>("/api/businesses/:id", async (request) => visibleBusiness(await openBusiness(store, request.params.id, visitorOf(request).ownerId)));

  app.put<ById>("/api/businesses/:id", async (request): Promise<Business> => {
    const visitor = countedVisitor(request, config);
    const business = await ownedBusiness(store, request.params.id, visitor.ownerId);
    const updated = { ...business, profile: readProfile(request.body), updatedAt: now().toISOString() };
    visitors.takeSave(visitor);
    await store.saveBusiness(updated);
    return visibleBusiness(updated);
  });

  app.get<ById>("/api/businesses/:id/calls", async (request) => {
    const { ownerId } = visitorOf(request);
    const business = await openBusiness(store, request.params.id, ownerId);
    return (await store.listCalls(business.id)).filter((call) => maySeeCall(business, call, ownerId)).map(visibleCall);
  });
}
