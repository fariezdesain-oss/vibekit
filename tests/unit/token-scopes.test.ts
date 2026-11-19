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
});

