import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  isPrivateOrReservedIp,
  resolveCanonicalOrigin,
} from "@/core/oauth";

describe("P0-2: resolveCanonicalOrigin host/header hardening", () => {
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;
  const originalBetterAuthUrl = process.env.BETTER_AUTH_URL;
  const originalTrustedHosts = process.env.OAUTH_TRUSTED_HOSTS;

  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.BETTER_AUTH_URL;
    delete process.env.OAUTH_TRUSTED_HOSTS;
  });

  afterEach(() => {
    if (originalAppUrl !== undefined) {
      process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
    } else {
      delete process.env.NEXT_PUBLIC_APP_URL;
    }
    if (originalBetterAuthUrl !== undefined) {
      process.env.BETTER_AUTH_URL = originalBetterAuthUrl;
    } else {
      delete process.env.BETTER_AUTH_URL;
    }
    if (originalTrustedHosts !== undefined) {
      process.env.OAUTH_TRUSTED_HOSTS = originalTrustedHosts;
    } else {
      delete process.env.OAUTH_TRUSTED_HOSTS;
    }
  });

  it("ignores spoofed X-Forwarded-Host when canonical non-loopback app URL is configured", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://vibekit.app";

    const req = new Request("https://vibekit.app/.well-known/oauth-authorization-server", {
      headers: {
        "x-forwarded-host": "attacker.example",
        "x-forwarded-proto": "http, https",
      },
    });

    expect(resolveCanonicalOrigin(req)).toBe("https://vibekit.app");

    const downgradeReq = new Request("https://vibekit.app/.well-known/oauth-authorization-server", {
      headers: {
        "x-forwarded-host": "vibekit.app",
        "x-forwarded-proto": "http",
      },
    });
    expect(resolveCanonicalOrigin(downgradeReq)).toBe("https://vibekit.app");
  });

  it("rejects untrusted X-Forwarded-Host even when env origin is unset or loopback", () => {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";

    const req = new Request("http://localhost:3000/.well-known/oauth-authorization-server", {
      headers: {
        "x-forwarded-host": "attacker.example",
        "x-forwarded-proto": "https",
      },
    });

    expect(resolveCanonicalOrigin(req)).toBe("http://localhost:3000");
  });

  it("does not misinterpret x-forwarded-proto substring match as https", () => {
    const req = new Request("http://localhost:3000/.well-known/oauth-authorization-server", {
      headers: {
        "x-forwarded-host": "demo-tunnel.trycloudflare.com",
        "x-forwarded-proto": "x-not-https-at-all",
      },
    });

    expect(resolveCanonicalOrigin(req)).toBe(
      "http://demo-tunnel.trycloudflare.com",
    );
  });
});

describe("P0-3: CIMD SSRF DNS & streaming byte-cap protection", () => {
  it("identifies private, loopback, link-local, CGNAT, and IPv4-mapped IPv6 addresses", () => {
    expect(isPrivateOrReservedIp("127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("10.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("172.16.5.10")).toBe(true);
    expect(isPrivateOrReservedIp("192.168.1.1")).toBe(true);
    expect(isPrivateOrReservedIp("169.254.169.254")).toBe(true);
    expect(isPrivateOrReservedIp("100.64.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("::1")).toBe(true);
    expect(isPrivateOrReservedIp("fc00::1")).toBe(true);
    expect(isPrivateOrReservedIp("fe80::1")).toBe(true);
    expect(isPrivateOrReservedIp("fec0::1")).toBe(true);
    expect(isPrivateOrReservedIp("64:ff9b::127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("64:ff9b:1::10.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("2002:7f00:0001::1")).toBe(true);
    expect(isPrivateOrReservedIp("2001:0:4136:e378:8000:63bf:3fff:fdd2")).toBe(true);
    expect(isPrivateOrReservedIp("::ffff:0:127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("::ffff:127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("::ffff:169.254.169.254")).toBe(true);

    expect(isPrivateOrReservedIp("93.184.216.34")).toBe(false);
    expect(isPrivateOrReservedIp("2606:4700:4700::1111")).toBe(false);
  });

  it("fails closed on expired CIMD refresh when target returns 404 or resolves to private IP", async () => {
    vi.resetModules();
    const mockFetch = vi.fn(
      async () => new Response("Not Found", { status: 404 }),
    ) as unknown as typeof fetch;

    const expiredCachedRow = {
      id: "cimd-1",
      clientId: "https://stale.example/meta.json",
      registrationType: "cimd",
      clientName: "Stale Client",
      clientSecretHash: null,
      redirectUris: ["https://stale.example/cb"],
      grantTypes: ["authorization_code", "refresh_token"],
      tokenEndpointAuthMethod: "none",
      metadataFetchedAt: new Date(0),
      createdAt: new Date(),
    };

    vi.doMock("@/db/client", () => ({
      getDb: () => ({
        select: () => ({
          from: () => ({
            where: () => ({
              limit: async () => [expiredCachedRow],
            }),
          }),
        }),
      }),
      withTransaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({}),
    }));

    try {
      const { resolveOAuthClient } = await import("@/db/repositories/oauth-repo");
      const notFoundClient = await resolveOAuthClient("https://stale.example/meta.json", {
        dnsLookup: async () => [{ address: "93.184.216.34", family: 4 }],
        fetcher: mockFetch,
      });
      expect(notFoundClient).toBeNull();

      const ssrfClient = await resolveOAuthClient("https://stale.example/meta.json", {
        dnsLookup: async () => [{ address: "169.254.169.254", family: 4 }],
        fetcher: mockFetch,
      });
      expect(ssrfClient).toBeNull();
    } finally {
      vi.doUnmock("@/db/client");
    }
  });

  it("blocks CIMD fetch when DNS resolves to a private/loopback IP", async () => {
    vi.resetModules();
    const fetchSpy = vi.fn();

    vi.doMock("@/db/client", () => ({
      getDb: () => ({
        select: () => ({
          from: () => ({
            where: () => ({
              limit: async () => [],
            }),
          }),
        }),
      }),
      withTransaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({}),
    }));

    try {
      const { resolveOAuthClient } = await import("@/db/repositories/oauth-repo");
      const client = await resolveOAuthClient("https://rebind.attacker.example/meta.json", {
        dnsLookup: async () => [{ address: "127.0.0.1", family: 4 }],
        fetcher: fetchSpy as unknown as typeof fetch,
      });

      expect(client).toBeNull();
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      vi.doUnmock("@/db/client");
    }
  });

  it("aborts streaming CIMD response without buffering entire payload when > 32 KB chunked", async () => {
    vi.resetModules();
    let chunksPulled = 0;

    const hugeStream = new ReadableStream<Uint8Array>({
      pull(controller) {
        chunksPulled += 1;
        if (chunksPulled > 20) {
          controller.close();
          return;
        }
        controller.enqueue(new Uint8Array(16_384).fill(97));
      },
    });

    const mockFetch = vi.fn(
      async () =>
        new Response(hugeStream, {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    ) as unknown as typeof fetch;

    vi.doMock("@/db/client", () => ({
      getDb: () => ({
        select: () => ({
          from: () => ({
            where: () => ({
              limit: async () => [],
            }),
          }),
        }),
      }),
      withTransaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({}),
    }));

    try {
      const { resolveOAuthClient } = await import("@/db/repositories/oauth-repo");
      const client = await resolveOAuthClient("https://huge.attacker.example/meta.json", {
        dnsLookup: async () => [{ address: "93.184.216.34", family: 4 }],
        fetcher: mockFetch,
      });

      expect(client).toBeNull();
      expect(chunksPulled).toBeLessThanOrEqual(4);
    } finally {
      vi.doUnmock("@/db/client");
    }
  });
});
