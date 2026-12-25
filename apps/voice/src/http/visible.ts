import type { Business, CallRecord } from "@pickup/core";

/**
 * What a visitor's page is given. A visitor's id is all it takes to be them, and the browser keeps it
 * where scripts can't read it, so it never goes back out in an answer. The fields stay, blank, because
 * the website checks for them.
 */
export const visibleBusiness = (business: Business): Business => ({ ...business, ownerId: "" });
export const visibleCall = (call: CallRecord): CallRecord => ({ ...call, visitorId: null });
