import { beforeEach, describe, expect, it, vi } from "vitest";
import { encryptApiToken, generateApiToken } from "@/lib/tokens";

const TOKEN_ID = "22222222-2222-4222-8222-222222222222";
const TEST_SECRET = "unit-test-token-encryption-secret-32-chars";

const insertReturningMock = vi.fn();
const insertValuesMock = vi.fn(() => ({ returning: insertReturningMock }));
const insertMock = vi.fn(() => ({ values: insertValuesMock }));

const selectLimitMock = vi.fn();
const selectWhereMock = vi.fn<
  () => Promise<unknown[]> & { limit: typeof selectLimitMock }
>(() => Object.assign(Promise.resolve([] as unknown[]), { limit: selectLimitMock }));
const selectFromMock = vi.fn(() => ({ where: selectWhereMock }));
const selectMock = vi.fn(() => ({ from: selectFromMock }));

const updateReturningMock = vi.fn();
const updateWhereMock = vi.fn(() => ({ returning: updateReturningMock }));
const updateSetMock = vi.fn(() => ({ where: updateWhereMock }));
const updateMock = vi.fn(() => ({ set: updateSetMock }));

const requireSessionMock = vi.fn();

const txDbMock = {
  insert: insertMock,
  select: selectMock,
  update: updateMock,
};

vi.mock("@/db/client", () => ({
  getDb: () => txDbMock,
  withTransaction: async (fn: (tx: typeof txDbMock) => Promise<unknown>) => fn(txDbMock),
}));

vi.mock("@/lib/auth", () => ({
  requireSession: requireSessionMock,
}));

describe("Token encrypted storage, reveal, and rotate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.BETTER_AUTH_SECRET = TEST_SECRET;
  });

  it("encrypts created token and returns canReveal=true in createTokenForUserTx", async () => {
    selectLimitMock.mockResolvedValueOnce([{ id: "user-1" }]);
    selectWhereMock
      .mockImplementationOnce(() => Object.assign(Promise.resolve([]), { limit: selectLimitMock }))
      .mockImplementationOnce(() => Object.assign(Promise.resolve([{ total: 0 }]), { limit: selectLimitMock }));

    insertReturningMock.mockImplementation(async () => {
      const inserted = (insertValuesMock.mock.calls[0] as unknown[])?.[0] as {
        prefix: string;
        tokenHash: string;
        encryptedToken: string;
        scopes: string[];
      };
      return [
        {
          id: TOKEN_ID,
          name: "Laptop",
          prefix: inserted.prefix,
          projectId: null,
          scopes: inserted.scopes,
          lastUsedByScope: {},
          lastUsedAt: null,
          revokedAt: null,
          createdAt: new Date("2026-11-20T09:00:00.000Z"),
          canReveal: Boolean(inserted.encryptedToken),
        },
      ];
    });

    const { createTokenForUserTx } = await import("@/db/repositories/tokens-repo");
    const result = await createTokenForUserTx({
      userId: "user-1",
      name: "Laptop",
      scopes: ["vibekit", "designkit"],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const inserted = (insertValuesMock.mock.calls[0] as unknown[])?.[0] as {
      encryptedToken: string;
      tokenHash: string;
    };
    expect(inserted.encryptedToken.startsWith("v1.")).toBe(true);
    expect(inserted.encryptedToken).not.toContain(result.plaintext);
    expect(result.token.canReveal).toBe(true);
    expect(result.plaintext.startsWith("vk_")).toBe(true);
  });

  it("reveals active encrypted token and distinguishes missing, legacy, and corrupt tokens", async () => {
    const { plaintext } = generateApiToken();
    const encryptedToken = encryptApiToken(plaintext, TEST_SECRET);
    const { revealUserToken } = await import("@/db/repositories/tokens-repo");

    selectLimitMock.mockResolvedValueOnce([]);
    expect(await revealUserToken("user-1", TOKEN_ID)).toEqual({
      ok: false,
      code: "NOT_FOUND",
    });

    selectLimitMock.mockResolvedValueOnce([{ id: TOKEN_ID, encryptedToken: null }]);
    const legacyRes = await revealUserToken("user-1", TOKEN_ID);
    expect(legacyRes.ok).toBe(false);
    if (!legacyRes.ok) {
      expect(legacyRes.code).toBe("LEGACY_TOKEN_UNRECOVERABLE");
    }

    selectLimitMock.mockResolvedValueOnce([
      { id: TOKEN_ID, encryptedToken: "v1.bad.payload.data" },
    ]);
    const corruptRes = await revealUserToken("user-1", TOKEN_ID);
    expect(corruptRes.ok).toBe(false);
    if (!corruptRes.ok) {
      expect(corruptRes.code).toBe("DECRYPTION_FAILED");
    }

    selectLimitMock.mockResolvedValueOnce([{ id: TOKEN_ID, encryptedToken }]);
    expect(await revealUserToken("user-1", TOKEN_ID)).toEqual({
      ok: true,
      plaintext,
    });
  });

  it("rotates token credentials while preserving row id and marking canReveal=true", async () => {
    updateReturningMock.mockImplementation(async () => {
      const updatedSet = (updateSetMock.mock.calls[0] as unknown[])?.[0] as {
        prefix: string;
        encryptedToken: string;
      };
      return [
        {
          id: TOKEN_ID,
          name: "Antigravity ide offline",
          prefix: updatedSet.prefix,
          projectId: null,
          scopes: ["vibekit", "designkit"],
          lastUsedByScope: {},
          lastUsedAt: null,
          revokedAt: null,
          createdAt: new Date("2026-11-19T08:00:00.000Z"),
          canReveal: true,
        },
      ];
    });

    const { rotateUserToken } = await import("@/db/repositories/tokens-repo");
    const rotated = await rotateUserToken("user-1", TOKEN_ID);

    expect(rotated).not.toBeNull();
    expect(rotated?.token.canReveal).toBe(true);
    expect(rotated?.plaintext.startsWith(rotated.token.prefix)).toBe(true);
  });

  it("enforces session auth, UUID validation, 404/409 statuses, and no-store cache header on reveal & rotate APIs", async () => {
    const { POST: revealPost } = await import(
      "@/app/api/app/tokens/[id]/reveal/route"
    );
    const { POST: rotatePost } = await import(
      "@/app/api/app/tokens/[id]/rotate/route"
    );

    requireSessionMock.mockResolvedValueOnce(null);
    const unauthRes = await revealPost(new Request("http://localhost"), {
      params: Promise.resolve({ id: TOKEN_ID }),
    });
    expect(unauthRes.status).toBe(401);

    requireSessionMock.mockResolvedValue({ user: { id: "user-1" } });
    const badIdRes = await revealPost(new Request("http://localhost"), {
      params: Promise.resolve({ id: "not-a-uuid" }),
    });
    expect(badIdRes.status).toBe(400);

    selectLimitMock.mockResolvedValueOnce([{ id: TOKEN_ID, encryptedToken: null }]);
    const legacyApiRes = await revealPost(new Request("http://localhost"), {
      params: Promise.resolve({ id: TOKEN_ID }),
    });
    expect(legacyApiRes.status).toBe(409);
    expect(legacyApiRes.headers.get("Cache-Control")).toBe("no-store");
    expect(await legacyApiRes.json()).toMatchObject({
      error: { code: "LEGACY_TOKEN_UNRECOVERABLE" },
    });

    selectLimitMock.mockResolvedValueOnce([
      { id: TOKEN_ID, encryptedToken: "v1.bad.payload.data" },
    ]);
    const decryptFailApiRes = await revealPost(new Request("http://localhost"), {
      params: Promise.resolve({ id: TOKEN_ID }),
    });
    expect(decryptFailApiRes.status).toBe(409);
    expect(decryptFailApiRes.headers.get("Cache-Control")).toBe("no-store");
    expect(await decryptFailApiRes.json()).toMatchObject({
      error: { code: "DECRYPTION_FAILED" },
    });

    const { plaintext } = generateApiToken();
    const encryptedToken = encryptApiToken(plaintext, TEST_SECRET);
    selectLimitMock.mockResolvedValueOnce([{ id: TOKEN_ID, encryptedToken }]);
    const okRevealRes = await revealPost(new Request("http://localhost"), {
      params: Promise.resolve({ id: TOKEN_ID }),
    });
    expect(okRevealRes.status).toBe(200);
    expect(okRevealRes.headers.get("Cache-Control")).toBe("no-store");
    expect(await okRevealRes.json()).toEqual({ plaintext });

    updateReturningMock.mockResolvedValueOnce([]);
    const missingRotateRes = await rotatePost(new Request("http://localhost"), {
      params: Promise.resolve({ id: TOKEN_ID }),
    });
    expect(missingRotateRes.status).toBe(404);

    updateReturningMock.mockResolvedValueOnce([
      {
        id: TOKEN_ID,
        name: "vdesignkit",
        prefix: "vk_new12",
        projectId: null,
        scopes: ["vibekit", "designkit"],
        lastUsedByScope: {},
        lastUsedAt: null,
        revokedAt: null,
        createdAt: new Date("2026-11-20T09:00:00.000Z"),
        canReveal: true,
      },
    ]);
    const okRotateRes = await rotatePost(new Request("http://localhost"), {
      params: Promise.resolve({ id: TOKEN_ID }),
    });
    expect(okRotateRes.status).toBe(200);
    expect(okRotateRes.headers.get("Cache-Control")).toBe("no-store");
    const rotateJson = (await okRotateRes.json()) as {
      token: { canReveal: boolean };
      plaintext: string;
    };
    expect(rotateJson.token.canReveal).toBe(true);
    expect(rotateJson.plaintext.startsWith("vk_")).toBe(true);
  });
});
