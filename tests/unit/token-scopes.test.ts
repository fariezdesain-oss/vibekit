import { describe, expect, it, vi } from "vitest";
import {
  authenticateTokenWithStoreForScope,
  type TokenAuthStore,
} from "@/db/repositories/tokens-repo";
import { generateApiToken } from "@/lib/tokens";

describe("Multi-scope API token authentication", () => {
  it("allows matching scope, rejects missing scope with 403, and rejects revoked/invalid with 401", async () => {
    const generated = generateApiToken();
    const touchLastUsedAt = vi.fn().mockResolvedValue(undefined);
    const baseRecord = {
      id: "tok-1",
      userId: "user-1",
      projectId: null,
      tokenHash: generated.tokenHash,
      scopes: ["vibekit"] as Array<"vibekit" | "designkit">,
      lastUsedByScope: {},
      revokedAt: null,
      lastUsedAt: null,
    };

    const store: TokenAuthStore = {
      findByHash: vi.fn().mockResolvedValue(baseRecord),
      touchLastUsedAt,
    };

    const vkOk = await authenticateTokenWithStoreForScope(
      `Bearer ${generated.plaintext}`,
      "vibekit",
      store,
    );
    expect(vkOk.ok).toBe(true);
    expect(touchLastUsedAt).toHaveBeenCalledWith("tok-1", expect.any(Date), "vibekit");

    const dkForbidden = await authenticateTokenWithStoreForScope(
      `Bearer ${generated.plaintext}`,
      "designkit",
      store,
    );
    expect(dkForbidden).toEqual({
      ok: false,
      status: 403,
      code: "FORBIDDEN_SCOPE",
    });

    const dualStore: TokenAuthStore = {
      findByHash: vi.fn().mockResolvedValue({
        ...baseRecord,
        scopes: ["vibekit", "designkit"],
      }),
      touchLastUsedAt: vi.fn().mockResolvedValue(undefined),
    };
    const dkOk = await authenticateTokenWithStoreForScope(
      `Bearer ${generated.plaintext}`,
      "designkit",
      dualStore,
    );
    expect(dkOk.ok).toBe(true);

    const revokedStore: TokenAuthStore = {
      findByHash: vi.fn().mockResolvedValue({
        ...baseRecord,
        revokedAt: new Date(),
      }),
      touchLastUsedAt: vi.fn().mockResolvedValue(undefined),
    };
    const revokedRes = await authenticateTokenWithStoreForScope(
      `Bearer ${generated.plaintext}`,
      "vibekit",
      revokedStore,
    );
    expect(revokedRes).toEqual({
      ok: false,
      status: 401,
      code: "UNAUTHORIZED",
    });
  });

  it("treats legacy tokens without explicit scopes as vibekit-only", async () => {
    const generated = generateApiToken();
    const store: TokenAuthStore = {
      findByHash: vi.fn().mockResolvedValue({
        id: "tok-legacy",
        userId: "user-1",
        projectId: null,
        tokenHash: generated.tokenHash,
        revokedAt: null,
        lastUsedAt: null,
      }),
      touchLastUsedAt: vi.fn().mockResolvedValue(undefined),
    };

    const vkOk = await authenticateTokenWithStoreForScope(
      `Bearer ${generated.plaintext}`,
      "vibekit",
      store,
    );
    expect(vkOk.ok).toBe(true);

    const dkDenied = await authenticateTokenWithStoreForScope(
      `Bearer ${generated.plaintext}`,
      "designkit",
      store,
    );
    expect(dkDenied.ok).toBe(false);
    if (!dkDenied.ok) {
      expect(dkDenied.status).toBe(403);
    }
  });

  it("handles Invalid Date in shouldUpdateLastUsedAt safely", async () => {
    const { shouldUpdateLastUsedAt } = await import(
      "@/db/repositories/tokens-repo"
    );
    expect(shouldUpdateLastUsedAt(new Date("not-a-date"))).toBe(true);
    expect(shouldUpdateLastUsedAt(new Date(Date.now() - 1_000))).toBe(false);
  });

  it("recognizes active OAuth 2.1 connections and legacy vibekit tokens in hasUserConnectedScope", async () => {
    vi.resetModules();
    const { apiTokens, oauthTokens } = await import("@/db/schema");
    let staticRows: Array<{
      scopes: string[];
      lastUsedByScope: Record<string, string>;
      lastUsedAt: Date | null;
    }> = [];
    let oauthRows: Array<{ scopes: string[] }> = [];

    vi.doMock("@/db/client", () => ({
      getDb: () => ({
        select: () => ({
          from: (table: unknown) => ({
            where: () => {
              if (table === apiTokens) {
                return {
                  orderBy: async () => staticRows,
                };
              }
              if (table === oauthTokens) {
                return Promise.resolve(oauthRows);
              }
              return Promise.resolve([]);
            },
          }),
        }),
      }),
    }));

    try {
      const { hasUserConnectedScope } = await import(
        "@/db/repositories/tokens-repo"
      );

      staticRows = [];
      oauthRows = [{ scopes: ["vibekit", "designkit", "offline_access"] }];
      expect(await hasUserConnectedScope("u-1", "designkit")).toBe(true);

      staticRows = [
        {
          scopes: ["vibekit"],
          lastUsedByScope: {},
          lastUsedAt: new Date("2026-11-18T10:00:00.000Z"),
        },
      ];
      oauthRows = [];
      expect(await hasUserConnectedScope("u-1", "vibekit")).toBe(true);
      expect(await hasUserConnectedScope("u-1", "designkit")).toBe(false);
    } finally {
      vi.doUnmock("@/db/client");
    }
  });
});

