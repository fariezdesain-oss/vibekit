import { beforeEach, describe, expect, it, vi } from "vitest";

const VALID_UUID = "22222222-2222-4222-8222-222222222222";

const requireSessionMock = vi.fn();
const checkRateLimitMock = vi.fn();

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

describe("guardUuidMutation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    checkRateLimitMock.mockResolvedValue({ allowed: true, resetAt: 0 });
  });

  it("enforces same-origin CSRF, fresh session, rate limit, and UUID validation", async () => {
    const { guardUuidMutation } = await import("@/lib/mutation-guard");
    const rateConfig = {
      keyPrefix: "app-test",
      prefix: "vibekit:test",
      rateLimitMessage: "Terlalu banyak permintaan.",
      invalidIdMessage: "ID item tidak valid.",
    };

    const crossSite = await guardUuidMutation(
      new Request("http://localhost:3000/api/test", {
        method: "POST",
        headers: {
          "sec-fetch-site": "cross-site",
          origin: "https://evil.example",
        },
      }),
      { params: Promise.resolve({ id: VALID_UUID }) },
      rateConfig,
    );
    expect(crossSite.ok).toBe(false);
    if (!crossSite.ok) {
      expect(crossSite.response.status).toBe(403);
    }
    expect(requireSessionMock).not.toHaveBeenCalled();

    requireSessionMock.mockResolvedValueOnce(null);
    const unauth = await guardUuidMutation(
      new Request("http://localhost:3000/api/test", {
        method: "POST",
        headers: {
          "sec-fetch-site": "same-origin",
          origin: "http://localhost:3000",
          host: "localhost:3000",
        },
      }),
      { params: Promise.resolve({ id: VALID_UUID }) },
      rateConfig,
    );
    expect(unauth.ok).toBe(false);
    if (!unauth.ok) {
      expect(unauth.response.status).toBe(401);
    }
    expect(requireSessionMock).toHaveBeenCalledWith({
      disableCookieCache: true,
    });

    requireSessionMock.mockResolvedValue({ user: { id: "user-1" } });
    checkRateLimitMock.mockResolvedValueOnce({
      allowed: false,
      resetAt: 1700000000000,
    });
    const rateLimited = await guardUuidMutation(
      new Request("http://localhost:3000/api/test", {
        method: "POST",
        headers: {
          "sec-fetch-site": "same-origin",
          origin: "http://localhost:3000",
          host: "localhost:3000",
        },
      }),
      { params: Promise.resolve({ id: VALID_UUID }) },
      rateConfig,
    );
    expect(rateLimited.ok).toBe(false);
    if (!rateLimited.ok) {
      expect(rateLimited.response.status).toBe(429);
      expect(await rateLimited.response.json()).toMatchObject({
        error: { code: "RATE_LIMITED", message: "Terlalu banyak permintaan." },
      });
    }

    const badId = await guardUuidMutation(
      new Request("http://localhost:3000/api/test", {
        method: "POST",
        headers: {
          "sec-fetch-site": "same-origin",
          origin: "http://localhost:3000",
          host: "localhost:3000",
        },
      }),
      { params: Promise.resolve({ id: "not-a-uuid" }) },
      rateConfig,
    );
    expect(badId.ok).toBe(false);
    if (!badId.ok) {
      expect(badId.response.status).toBe(400);
      expect(await badId.response.json()).toMatchObject({
        error: { code: "VALIDATION_FAILED", message: "ID item tidak valid." },
      });
    }

    const ok = await guardUuidMutation(
      new Request("http://localhost:3000/api/test", {
        method: "POST",
        headers: {
          "sec-fetch-site": "same-origin",
          origin: "http://localhost:3000",
          host: "localhost:3000",
        },
      }),
      { params: Promise.resolve({ id: VALID_UUID }) },
      rateConfig,
    );
    expect(ok).toEqual({ ok: true, userId: "user-1", id: VALID_UUID });
  });

  it("applies default per-user rate limit on guardSameOriginSession and verifies rightmost x-forwarded-proto in CSRF", async () => {
    const { guardSameOriginSession } = await import("@/lib/mutation-guard");
    const { verifySameOriginMutation } = await import("@/lib/csrf");

    requireSessionMock.mockResolvedValue({ user: { id: "user-2" } });
    checkRateLimitMock.mockResolvedValueOnce({
      allowed: false,
      resetAt: 1700000000000,
    });
    const limited = await guardSameOriginSession(
      new Request("http://localhost:3000/api/app/projects", {
        method: "POST",
        headers: {
          "sec-fetch-site": "same-origin",
          origin: "http://localhost:3000",
          host: "localhost:3000",
        },
      }),
    );
    expect(limited.ok).toBe(false);
    if (!limited.ok) {
      expect(limited.response.status).toBe(429);
    }

    const req = new Request("http://localhost:3000/api/app/projects", {
      method: "POST",
      headers: {
        origin: "https://localhost:3000",
        host: "localhost:3000",
        "x-forwarded-proto": "http, https",
      },
    });
    expect(verifySameOriginMutation(req.headers, req)).toBe(true);
  });
});

