import { describe, expect, it, vi } from "vitest";
import {
  buildRateLimitHeaders,
  checkMcpRateLimit,
  extractClientIp,
} from "@/lib/ratelimit";
import { handleOAuthMcpHttpRequest } from "@/mcp/oauth-http-handler";
import { createCombinedMcpServer } from "@/mcp/combined-server";

describe("P0-4: Rate-limit hardening, Upstash error resilience, and OAuth refresh bypass prevention", () => {
  it("extracts rightmost proxy-appended IP from x-forwarded-for and ignores spoofable cf-connecting-ip by default", () => {
    const req = new Request("https://vibekit.app/api/oauth/register", {
      headers: {
        "x-forwarded-for": "1.2.3.4, 198.51.100.42",
      },
    });
    expect(extractClientIp(req)).toBe("198.51.100.42");

    const spoofedCfReq = new Request("https://vibekit.app/api/oauth/register", {
      headers: {
        "x-forwarded-for": "1.2.3.4, 198.51.100.42",
        "cf-connecting-ip": "203.0.113.9",
      },
    });
    expect(extractClientIp(spoofedCfReq)).toBe("198.51.100.42");

    const prevTrusted = process.env.TRUSTED_PROXY_HEADER;
    const prevVercel = process.env.VERCEL;
    process.env.TRUSTED_PROXY_HEADER = "cf-connecting-ip";
    try {
      expect(extractClientIp(spoofedCfReq)).toBe("203.0.113.9");
      const missingTrustedReq = new Request("https://vibekit.app/api/oauth/register", {
        headers: {
          "x-forwarded-for": "1.2.3.4, 198.51.100.42",
          "x-real-ip": "198.51.100.42",
        },
      });
      expect(extractClientIp(missingTrustedReq)).toBe("unknown");
    } finally {
      if (prevTrusted === undefined) {
        delete process.env.TRUSTED_PROXY_HEADER;
      } else {
        process.env.TRUSTED_PROXY_HEADER = prevTrusted;
      }
      if (prevVercel === undefined) {
        delete process.env.VERCEL;
      } else {
        process.env.VERCEL = prevVercel;
      }
    }

    delete process.env.VERCEL;
    const spoofedVercelHeader = new Request("https://vibekit.app/api/oauth/register", {
      headers: {
        "x-vercel-forwarded-for": "203.0.113.77",
        "x-forwarded-for": "198.51.100.55",
      },
    });
    expect(extractClientIp(spoofedVercelHeader)).toBe("198.51.100.55");
    process.env.VERCEL = "1";
    try {
      expect(extractClientIp(spoofedVercelHeader)).toBe("203.0.113.77");
    } finally {
      if (prevVercel === undefined) {
        delete process.env.VERCEL;
      } else {
        process.env.VERCEL = prevVercel;
      }
    }
  });

  it("fails closed in production when failClosed is true and Upstash Redis env vars are missing", async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
    const prevToken = process.env.UPSTASH_REDIS_REST_TOKEN;
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    try {
      const closedRes = await checkMcpRateLimit("oauth-dcr:1.2.3.4", {
        failClosed: true,
      });
      expect(closedRes).toEqual({ allowed: false, unavailable: true });
    } finally {
      if (prevNodeEnv === undefined) {
        delete (process.env as Record<string, string | undefined>).NODE_ENV;
      } else {
        (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
      }
      if (prevUrl !== undefined) process.env.UPSTASH_REDIS_REST_URL = prevUrl;
      if (prevToken !== undefined) process.env.UPSTASH_REDIS_REST_TOKEN = prevToken;
    }
  });

  it("handles limiter exceptions gracefully without throwing 500 (fail-open default vs fail-closed option)", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const openRes = await checkMcpRateLimit("user:u-1", {
        url: "https://redis.example",
        token: "secret",
        limiterOverride: async () => {
          throw new Error("Upstash timeout");
        },
      });
      expect(openRes).toEqual({ allowed: true });

      const closedRes = await checkMcpRateLimit("oauth-dcr:1.2.3.4", {
        url: "https://redis.example",
        token: "secret",
        failClosed: true,
        limiterOverride: async () => {
          throw new Error("Upstash timeout");
        },
      });
      expect(closedRes).toEqual({ allowed: false, unavailable: true });
    } finally {
      errSpy.mockRestore();
    }
  });

  it("computes Retry-After header seconds from resetAt timestamp", () => {
    const headers = buildRateLimitHeaders(Date.now() + 12_500);
    const retryAfter = Number(headers["Retry-After"]);
    expect(retryAfter).toBeGreaterThanOrEqual(12);
    expect(retryAfter).toBeLessThanOrEqual(14);
  });

  it("keys OAuth MCP rate limit by userId rather than tokenId so refreshing tokens cannot reset quota", async () => {
    vi.resetModules();
    const seenKeys: string[] = [];

    vi.doMock("@/lib/ratelimit", async () => {
      const actual = await vi.importActual<typeof import("@/lib/ratelimit")>(
        "@/lib/ratelimit",
      );
      return {
        ...actual,
        checkMcpRateLimit: vi.fn(async (key: string) => {
          seenKeys.push(key);
          return { allowed: true };
        }),
      };
    });

    try {
      const { handleOAuthMcpHttpRequest: handler } = await import(
        "@/mcp/oauth-http-handler"
      );

      await handler(
        new Request("https://vibekit.app/api/oauth/all/mcp", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json, text/event-stream",
            Authorization: "Bearer vko_token_1",
          },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
        }),
        {
          endpointPath: "/api/oauth/all/mcp",
          requiredScopes: ["vibekit", "designkit"],
          createServer: createCombinedMcpServer,
          authenticateOAuth: async () => ({
            ok: true,
            context: {
              tokenId: "tok-uuid-1",
              userId: "user-same",
              scopedProjectId: null,
              scopes: ["vibekit", "designkit"],
            },
          }),
        },
        { authenticate: async () => null, listProjects: async () => [] },
      );

      await handler(
        new Request("https://vibekit.app/api/oauth/all/mcp", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json, text/event-stream",
            Authorization: "Bearer vko_token_2",
          },
          body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
        }),
        {
          endpointPath: "/api/oauth/all/mcp",
          requiredScopes: ["vibekit", "designkit"],
          createServer: createCombinedMcpServer,
          authenticateOAuth: async () => ({
            ok: true,
            context: {
              tokenId: "tok-uuid-2",
              userId: "user-same",
              scopedProjectId: null,
              scopes: ["vibekit", "designkit"],
            },
          }),
        },
        { authenticate: async () => null, listProjects: async () => [] },
      );

      const userKeys = seenKeys.filter((k) => k.includes("user-same"));
      expect(userKeys).toHaveLength(2);
      expect(seenKeys.some((k) => k.includes("tok-uuid-1"))).toBe(false);
      expect(seenKeys.some((k) => k.includes("tok-uuid-2"))).toBe(false);
    } finally {
      vi.doUnmock("@/lib/ratelimit");
    }
  });
});

void handleOAuthMcpHttpRequest;

