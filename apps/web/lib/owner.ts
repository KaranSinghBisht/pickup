export const OWNER_COOKIE = "pickup_owner";
export const OWNER_HEADER = "x-pickup-owner";
const OWNER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function isOwnerId(value: string | null | undefined): value is string {
  return value != null && OWNER_ID.test(value);
}
