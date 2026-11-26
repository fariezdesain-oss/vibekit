import { beforeEach, describe, expect, it, vi } from "vitest";

const VALID_UUID = "22222222-2222-4222-8222-222222222222";

const requireSessionMock = vi.fn();
const checkRateLimitMock = vi.fn();
const updateTokenScopesForUserMock = vi.fn();
const revokeUserTokenMock = vi.fn();
const revokeUserOAuthConnectionMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireSession: requireSessionMock,
}));

vi.mock("@/lib/ratelimit", () => ({
  checkRateLimit: checkRateLimitMock,
  buildRateLimitHeaders: (resetAt: number) => ({
    "Retry-After": "60",
    "X-RateLimit-Reset": String(resetAt),
  }),
}));

vi.mock("@/db/repositories/tokens-repo", () => ({
  updateTokenScopesForUser: updateTokenScopesForUserMock,
  revokeUserToken: revokeUserTokenMock,
}));

vi.mock("@/db/repositories/oauth-repo", () => ({
  revokeUserOAuthConnection: revokeUserOAuthConnectionMock,
}));

function makeRequest(
  method: "PATCH" | "DELETE",
  options?: { crossSite?: boolean; body?: unknown },
) {
  const headers: Record<string, string> = options?.crossSite
    ? {
        "sec-fetch-site": "cross-site",
        origin: "https://evil.example",
      }
    : {
        "sec-fetch-site": "same-origin",
        origin: "http://localhost:3000",
        host: "localhost:3000",
      };

  if (options?.body !== undefined) {
    headers["content-type"] = "application/json";
  }

  return new Request(`http://localhost:3000/api/app/test/${VALID_UUID}`, {
    method,
    headers,
    ...(options?.body !== undefined
      ? { body: JSON.stringify(options.body) }
      : {}),
  });
}

describe("Connect mutation route security (CSRF, fresh session, rate limit, no-store)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    checkRateLimitMock.mockResolvedValue({ allowed: true, resetAt: 0 });
  });

  it("hardens PATCH /api/app/tokens/[id]", async () => {
    const { PATCH } = await import("@/app/api/app/tokens/[id]/route");

    const crossSiteRes = await PATCH(
      makeRequest("PATCH", {
        crossSite: true,
        body: { scopes: ["vibekit"] },
      }),
      { params: Promise.resolve({ id: VALID_UUID }) },
    );
    expect(crossSiteRes.status).toBe(403);
    expect(await crossSiteRes.json()).toMatchObject({
      error: { code: "FORBIDDEN" },
    });
    expect(requireSessionMock).not.toHaveBeenCalled();

    requireSessionMock.mockResolvedValueOnce(null);
    const unauthRes = await PATCH(
      makeRequest("PATCH", { body: { scopes: ["vibekit"] } }),
      { params: Promise.resolve({ id: VALID_UUID }) },
    );
    expect(unauthRes.status).toBe(401);
    expect(requireSessionMock).toHaveBeenCalledWith({
      disableCookieCache: true,
    });

    requireSessionMock.mockResolvedValue({ user: { id: "user-1" } });
    checkRateLimitMock.mockResolvedValueOnce({
      allowed: false,
      resetAt: 1700000000000,
    });
    const rateRes = await PATCH(
      makeRequest("PATCH", { body: { scopes: ["vibekit"] } }),
      { params: Promise.resolve({ id: VALID_UUID }) },
    );
    expect(rateRes.status).toBe(429);
    expect(await rateRes.json()).toMatchObject({
      error: { code: "RATE_LIMITED" },
    });

    const badIdRes = await PATCH(
      makeRequest("PATCH", { body: { scopes: ["vibekit"] } }),
      { params: Promise.resolve({ id: "not-a-uuid" }) },
    );
    expect(badIdRes.status).toBe(400);
    expect(await badIdRes.json()).toMatchObject({
      error: { code: "VALIDATION_FAILED" },
    });

    updateTokenScopesForUserMock.mockResolvedValueOnce(null);
    const notFoundRes = await PATCH(
      makeRequest("PATCH", { body: { scopes: ["vibekit"] } }),
      { params: Promise.resolve({ id: VALID_UUID }) },
    );
    expect(notFoundRes.status).toBe(404);
    expect(await notFoundRes.json()).toMatchObject({
      error: { code: "NOT_FOUND" },
    });

    updateTokenScopesForUserMock.mockResolvedValueOnce({
      id: VALID_UUID,
      scopes: ["vibekit", "designkit"],
    });
    const okRes = await PATCH(
      makeRequest("PATCH", { body: { scopes: ["vibekit", "designkit"] } }),
      { params: Promise.resolve({ id: VALID_UUID }) },
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Cache-Control")).toBe("no-store");
  });

  it("hardens DELETE /api/app/tokens/[id]", async () => {
    const { DELETE } = await import("@/app/api/app/tokens/[id]/route");

    const crossSiteRes = await DELETE(
      makeRequest("DELETE", { crossSite: true }),
      { params: Promise.resolve({ id: VALID_UUID }) },
    );
    expect(crossSiteRes.status).toBe(403);
    expect(await crossSiteRes.json()).toMatchObject({
      error: { code: "FORBIDDEN" },
    });
    expect(requireSessionMock).not.toHaveBeenCalled();

    requireSessionMock.mockResolvedValueOnce(null);
    const unauthRes = await DELETE(makeRequest("DELETE"), {
      params: Promise.resolve({ id: VALID_UUID }),
    });
    expect(unauthRes.status).toBe(401);
    expect(requireSessionMock).toHaveBeenCalledWith({
      disableCookieCache: true,
    });

    requireSessionMock.mockResolvedValue({ user: { id: "user-1" } });
    checkRateLimitMock.mockResolvedValueOnce({
      allowed: false,
      resetAt: 1700000000000,
    });
    const rateRes = await DELETE(makeRequest("DELETE"), {
      params: Promise.resolve({ id: VALID_UUID }),
    });
    expect(rateRes.status).toBe(429);
    expect(await rateRes.json()).toMatchObject({
      error: { code: "RATE_LIMITED" },
    });

    const badIdRes = await DELETE(makeRequest("DELETE"), {
      params: Promise.resolve({ id: "not-a-uuid" }),
    });
    expect(badIdRes.status).toBe(400);
    expect(await badIdRes.json()).toMatchObject({
      error: { code: "VALIDATION_FAILED" },
    });

    revokeUserTokenMock.mockResolvedValueOnce(null);
    const notFoundRes = await DELETE(makeRequest("DELETE"), {
      params: Promise.resolve({ id: VALID_UUID }),
    });
    expect(notFoundRes.status).toBe(404);
    expect(await notFoundRes.json()).toMatchObject({
      error: { code: "NOT_FOUND" },
    });

    revokeUserTokenMock.mockResolvedValueOnce({ id: VALID_UUID });
    const okRes = await DELETE(makeRequest("DELETE"), {
      params: Promise.resolve({ id: VALID_UUID }),
    });
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Cache-Control")).toBe("no-store");
  });

  it("hardens DELETE /api/app/oauth-connections/[id]", async () => {
    const { DELETE } = await import(
      "@/app/api/app/oauth-connections/[id]/route"
    );

    const crossSiteRes = await DELETE(
      makeRequest("DELETE", { crossSite: true }),
      { params: Promise.resolve({ id: VALID_UUID }) },
    );
    expect(crossSiteRes.status).toBe(403);
    expect(await crossSiteRes.json()).toMatchObject({
      error: { code: "FORBIDDEN" },
    });
    expect(requireSessionMock).not.toHaveBeenCalled();

    requireSessionMock.mockResolvedValueOnce(null);
    const unauthRes = await DELETE(makeRequest("DELETE"), {
      params: Promise.resolve({ id: VALID_UUID }),
    });
    expect(unauthRes.status).toBe(401);
    expect(requireSessionMock).toHaveBeenCalledWith({
      disableCookieCache: true,
    });

    requireSessionMock.mockResolvedValue({ user: { id: "user-1" } });
    checkRateLimitMock.mockResolvedValueOnce({
      allowed: false,
      resetAt: 1700000000000,
    });
    const rateRes = await DELETE(makeRequest("DELETE"), {
      params: Promise.resolve({ id: VALID_UUID }),
    });
    expect(rateRes.status).toBe(429);
    expect(await rateRes.json()).toMatchObject({
      error: { code: "RATE_LIMITED" },
    });

    const badIdRes = await DELETE(makeRequest("DELETE"), {
      params: Promise.resolve({ id: "not-a-uuid" }),
    });
    expect(badIdRes.status).toBe(400);
    expect(await badIdRes.json()).toMatchObject({
      error: { code: "VALIDATION_FAILED" },
    });

    revokeUserOAuthConnectionMock.mockResolvedValueOnce(null);
    const notFoundRes = await DELETE(makeRequest("DELETE"), {
      params: Promise.resolve({ id: VALID_UUID }),
    });
    expect(notFoundRes.status).toBe(404);
    expect(await notFoundRes.json()).toMatchObject({
      error: { code: "NOT_FOUND" },
    });

    revokeUserOAuthConnectionMock.mockResolvedValueOnce({ id: VALID_UUID });
    const okRes = await DELETE(makeRequest("DELETE"), {
      params: Promise.resolve({ id: VALID_UUID }),
    });
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Cache-Control")).toBe("no-store");
  });
});

