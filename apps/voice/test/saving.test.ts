import { afterEach, describe, expect, it, vi } from "vitest";
import { networkOf, VisitorLimits, type Visitor } from "../src/limits/visitors.js";
import { testApp, TWILIO_ENV, type TestApp } from "./app-helpers.js";
import { OWNER, profile, STRANGER } from "./helpers.js";

let current: TestApp | null = null;
const start = async (env: Record<string, string> = {}) => (current = await testApp(env));
afterEach(async () => {
  await current?.app.close();
  current = null;
});

const create = ({ api }: TestApp, owner = OWNER, ip?: string | null) => api("POST", "/api/businesses", { profile: profile() }, owner, ip);
const owned = async ({ api }: TestApp) => (await api("GET", "/api/businesses")).body.length;

describe("saving businesses", () => {
  it("stops at 20 for one owner, even when they're all sent at once", async () => {
    const line = await start();
    const all = await Promise.all(Array.from({ length: 30 }, (_, index) => create(line, OWNER, `203.0.113.${index}`)));
    expect(all.filter(({ status }) => status === 200)).toHaveLength(20);
    expect(all.filter(({ status, body }) => status === 409 && body.error.code === "too_many")).toHaveLength(10);
    expect(await owned(line)).toBe(20);
    expect((await create(line, STRANGER)).status).toBe(200);
  });

  it("counts changes as well as new ones, and changes nothing once it's refused", async () => {
    const line = await start();
    const { id } = (await create(line)).body;
    const rename = (name: string) => line.api("PUT", `/api/businesses/${id}`, { profile: profile({ name }) });
    for (let count = 1; count < 40; count += 1) expect((await rename(`Name ${count}`)).status).toBe(200);
    expect(await rename("One too many")).toMatchObject({ status: 429, body: { error: { code: "too_many" } } });
    expect((await line.api("GET", `/api/businesses/${id}`)).body.profile.name).toBe("Name 39");
    expect((await create(line)).status).toBe(429);
    expect(await owned(line)).toBe(1);
  });

  it("doesn't count a form that was filled in wrongly", async () => {
    const line = await start();
    for (let count = 0; count < 50; count += 1) await line.api("POST", "/api/businesses", { profile: { name: "" } });
    expect((await create(line)).status).toBe(200);
  });

  it("needs the visitor's address on a server others can reach", async () => {
    const line = await start(TWILIO_ENV);
    expect((await create(line, OWNER, null)).body.error.code).toBe("no_visitor_ip");
    const { id } = (await create(line)).body;
    const change = await line.api("PUT", `/api/businesses/${id}`, { profile: profile() }, OWNER, null);
    expect(change.body.error.code).toBe("no_visitor_ip");
  });
});

describe("new businesses in one hour", () => {
  it("are few for one address, so nobody can fill our storage, while changes to them aren't", () => {
    const limits = new VisitorLimits();
    const tries = Array.from({ length: 40 }, (_, index) => {
      try {
        limits.takeNewBusiness({ ownerId: `v${index}`, ip: "203.0.113.7" });
        return true;
      } catch {
        return false;
      }
    });
    expect(tries.filter(Boolean)).toHaveLength(15);
    expect(() => limits.takeSave({ ownerId: "v1", ip: "203.0.113.7" })).not.toThrow();
  });
});

describe("new businesses in one day", () => {
  afterEach(() => void vi.useRealTimers());

  /** How many get in when each address tries once an hour for a day, from first to last. */
  function letIn(addresses: string[]): number {
    vi.useFakeTimers({ now: new Date("2026-12-23T00:00:00Z") });
    const limits = new VisitorLimits();
    let count = 0;
    for (let hour = 0; hour < 23; hour += 1) {
      for (const [index, ip] of addresses.entries()) {
        try {
          limits.takeNewBusiness({ ownerId: `v${hour}-${index}`, ip });
          count += 1;
        } catch (error) {
          expect(error).toMatchObject({ code: "too_many" });
        }
      }
      vi.advanceTimersByTime(60 * 60 * 1000);
    }
    return count;
  }

  it("are few for one address", () => expect(letIn(["203.0.113.7", "203.0.113.7"])).toBe(20));
  it("are few for one home's worth of IPv6 addresses", () =>
    expect(letIn(Array.from({ length: 50 }, (_, index) => `2001:db8:1:2::${index.toString(16)}`))).toBe(20));
  it("are limited for a whole block of IPv6 homes", () =>
    expect(letIn(Array.from({ length: 50 }, (_, index) => `2001:db8:1:${index.toString(16)}::1`))).toBe(60));
});

describe("the network an address belongs to", () => {
  it.each([
    ["203.0.113.7", "203.0.113.7"],
    ["::ffff:203.0.113.7", "203.0.113.7"],
    ["2001:0DB8:1:2:3:4:5:6", "2001:db8:1:2"],
    ["2001:db8::1", "2001:db8:0:0"],
    ["2001:db8:1:2::", "2001:db8:1:2"],
    ["::1", "0:0:0:0"],
    ["fe80::1%en0", "fe80:0:0:0"],
  ])("%s is in %s", (ip, network) => expect(networkOf(ip, 4)).toBe(network));
});

describe("saves in one hour", () => {
  const savesAllowed = (visitors: Visitor[]) => {
    const limits = new VisitorLimits();
    return visitors.filter((visitor) => {
      try {
        limits.takeSave(visitor);
        return true;
      } catch {
        return false;
      }
    }).length;
  };
  const many = (count: number, visitor: (index: number) => Visitor) => Array.from({ length: count }, (_, index) => visitor(index));

  it("are limited for each address, however many visitors it claims to be", () => {
    expect(savesAllowed(many(300, (index) => ({ ownerId: `v${index}`, ip: "203.0.113.7" })))).toBe(120);
  });

  it("are limited overall", () => {
    expect(savesAllowed(many(1_500, (index) => ({ ownerId: `v${index}`, ip: `ip${index}` })))).toBe(1_000);
  });

  it("don't use up everyone's share when one visitor is already over theirs", () => {
    const greedy = many(5_000, () => ({ ownerId: "greedy", ip: "203.0.113.7" }));
    expect(savesAllowed([...greedy, ...many(100, (index) => ({ ownerId: `v${index}`, ip: `ip${index}` }))])).toBe(140);
  });
});
