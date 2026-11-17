import { beforeEach, describe, expect, it, vi } from "vitest";
import { removeRevokedToken } from "@/lib/live-sync";

const deleteReturningMock = vi.fn();
const deleteWhereMock = vi.fn(() => ({ returning: deleteReturningMock }));
const deleteMock = vi.fn(() => ({ where: deleteWhereMock }));
const updateMock = vi.fn();

const selectOrderByMock = vi.fn();
const selectWhereMock = vi.fn(() => ({ orderBy: selectOrderByMock }));
const selectFromMock = vi.fn(() => ({ where: selectWhereMock }));
const selectMock = vi.fn(() => ({ from: selectFromMock }));

vi.mock("@/db/client", () => ({
  getDb: () => ({
    delete: deleteMock,
    update: updateMock,
    select: selectMock,
  }),
}));

describe("Token hard-delete revocation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("hard-deletes token row in revokeUserToken without calling update", async () => {
    deleteReturningMock.mockResolvedValue([{ id: "tok-1" }]);
    const { revokeUserToken } = await import("@/db/repositories/tokens-repo");

    const res = await revokeUserToken("user-1", "tok-1");
    expect(deleteMock).toHaveBeenCalledTimes(1);
    expect(updateMock).not.toHaveBeenCalled();
    expect(res).toEqual({ id: "tok-1" });
  });

  it("returns null when token to delete does not exist for user", async () => {
    deleteReturningMock.mockResolvedValue([]);
    const { revokeUserToken } = await import("@/db/repositories/tokens-repo");

    const res = await revokeUserToken("user-1", "missing-id");
    expect(res).toBeNull();
  });

  it("removes revoked token from UI token list state", () => {
    const tokens = [
      {
        id: "t-1",
        name: "Antigravity IDE",
        prefix: "vk_luuHJ",
        lastUsedAt: null,
        revokedAt: null,
        createdAt: "2026-11-16T12:00:00.000Z",
      },
      {
        id: "t-2",
        name: "clo",
        prefix: "vk_n-3MH",
        lastUsedAt: null,
        revokedAt: null,
        createdAt: "2026-11-18T12:00:00.000Z",
      },
    ];
    expect(removeRevokedToken(tokens, "t-2").map((t) => t.id)).toEqual(["t-1"]);
  });
});
