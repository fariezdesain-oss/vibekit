import { describe, expect, it, vi } from "vitest";
import { checkMcpRateLimit } from "@/lib/ratelimit";
import { handleMcpHttpRequest } from "@/mcp/http-handler";

describe("Rate limiting and payload size limits", () => {
  it("acts as a no-op when Upstash env vars are not configured", async () => {
    const res = await checkMcpRateLimit("tok-123", {
      url: "",
      token: "",
    });
    expect(res).toEqual({ allowed: true });
  });

  it("returns RATE_LIMITED when limiter rejects", async () => {
    const res = await checkMcpRateLimit("tok-123", {
      url: "https://redis.example.com",
      token: "secret",
      limiterOverride: async () => ({ success: false, reset: Date.now() + 30000 }),
    });
    expect(res.allowed).toBe(false);
  });

  it("rejects /api/mcp requests exceeding 2 MB body limit", async () => {
    const bigBody = "a".repeat(2_097_153);
    const req = new Request("http://localhost:3000/api/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        Authorization: "Bearer vk_valid",
      },
      body: bigBody,
    });

    const res = await handleMcpHttpRequest(req, {
      authenticate: vi.fn().mockResolvedValue({
        tokenId: "tok-1",
        userId: "u-1",
        scopedProjectId: null,
      }),
      listProjects: async () => [],
    });

    expect(res.status).toBe(413);
  });

  it("extractClientIp ignores spoofed x-real-ip unless TRUSTED_PROXY_HEADER is explicitly set", async () => {
    const { extractClientIp } = await import("@/lib/ratelimit");
    const prevTrusted = process.env.TRUSTED_PROXY_HEADER;
    const prevVercel = process.env.VERCEL;

    try {
      delete process.env.TRUSTED_PROXY_HEADER;
      delete process.env.VERCEL;

      const spoofedReq = new Request("https://vibekit.app/api/test", {
        headers: { "x-real-ip": "1.2.3.4" },
      });
      expect(extractClientIp(spoofedReq)).toBe("unknown");

      process.env.TRUSTED_PROXY_HEADER = "x-real-ip";
      expect(extractClientIp(spoofedReq)).toBe("1.2.3.4");
    } finally {
      if (prevTrusted === undefined) delete process.env.TRUSTED_PROXY_HEADER;
      else process.env.TRUSTED_PROXY_HEADER = prevTrusted;
      if (prevVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = prevVercel;
    }
  });
});

