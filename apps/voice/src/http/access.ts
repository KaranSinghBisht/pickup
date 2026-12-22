import { DEMO_BUSINESS_ID, type Business, type CallRecord } from "@pickup/core";
import { AppError, notFound } from "../errors.js";
import type { Store } from "../store/store.js";

const isDemo = (business: Business) => business.id === DEMO_BUSINESS_ID;

/** A business this visitor may look at and call: their own, or the shared demo. */
export async function openBusiness(store: Store, id: string, ownerId: string): Promise<Business> {
  const business = await store.getBusiness(id);
  if (!business || (business.ownerId !== ownerId && !isDemo(business))) throw notFound("business");
  return business;
}

export async function ownedBusiness(store: Store, id: string, ownerId: string): Promise<Business> {
  const business = await openBusiness(store, id, ownerId);
  if (business.ownerId !== ownerId) throw new AppError("read_only", 403, "The demo business can't be changed. Set up your own instead.");
  return business;
}

/** Owners see every call to their line. On the shared demo, visitors see only the calls they made. */
export function maySeeCall(business: Business, call: CallRecord, ownerId: string): boolean {
  return business.ownerId === ownerId || (isDemo(business) && call.visitorId === ownerId);
}

export async function openCall(store: Store, id: string, ownerId: string): Promise<{ business: Business; call: CallRecord }> {
  const call = await store.getCall(id);
  const business = call && (await store.getBusiness(call.businessId));
  if (!business || !maySeeCall(business, call, ownerId)) throw notFound("call");
  return { business, call };
}
