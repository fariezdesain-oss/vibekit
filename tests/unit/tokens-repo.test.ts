import { describe, expect, it, vi } from "vitest";
import { generateApiToken } from "@/lib/tokens";
import {
  authenticateTokenWithStore,
  shouldUpdateLastUsedAt,
  type TokenAuthStore,
} from "@/db/repositories/tokens-repo";

describe("Token repository auth and throttling", () => {
  it("throttles last_used_at updates to at most once per 60 seconds", () => {
    const now = new Date("2026-11-16T12:00:00.000Z");
    expect(shouldUpdateLastUsedAt(null, now)).toBe(true);
    expect(
      shouldUpdateLastUsedAt(new Date("2026-11-16T11:59:30.000Z"), now),
    ).toBe(false);
    expect(
      shouldUpdateLastUsedAt(new Date("2026-11-16T11:58:59.000Z"), now),
    ).toBe(true);
  });

  it("rejects missing, malformed, unknown, or revoked bearer tokens", async () => {
    const { plaintext, tokenHash } = generateApiToken();
    const store: TokenAuthStore = {
      findByHash: vi.fn().mockResolvedValue({
        id: "tok-1",
        userId: "user-1",
        projectId: null,
        tokenHash,
        revokedAt: new Date("2026-11-16T10:00:00.000Z"),
        lastUsedAt: null,
      }),
      touchLastUsedAt: vi.fn(),
    };

    expect(await authenticateTokenWithStore(null, store)).toBeNull();
    expect(await authenticateTokenWithStore("Bearer bad", store)).toBeNull();
    expect(
      await authenticateTokenWithStore(`Bearer ${plaintext}`, store),
    ).toBeNull();
    expect(store.touchLastUsedAt).not.toHaveBeenCalled();
  });

  it("authenticates valid active token and updates last_used_at when due", async () => {
    const { plaintext, tokenHash } = generateApiToken();
    const touchLastUsedAt = vi.fn().mockResolvedValue(undefined);
    const store: TokenAuthStore = {
      findByHash: vi.fn().mockResolvedValue({
        id: "tok-1",
        userId: "user-1",
        projectId: null,
        tokenHash,
        revokedAt: null,
        lastUsedAt: null,
      }),
      touchLastUsedAt,
    };

    const result = await authenticateTokenWithStore(
      `Bearer ${plaintext}`,
      store,
      new Date("2026-11-16T12:00:00.000Z"),
    );

    expect(result).toEqual({
      tokenId: "tok-1",
      userId: "user-1",
      scopedProjectId: null,
    });
    expect(touchLastUsedAt).toHaveBeenCalledTimes(1);
  });
});

