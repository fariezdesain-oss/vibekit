import { beforeEach, describe, expect, it, vi } from "vitest";

const requireSessionMock = vi.fn();
const signOutMock = vi.fn();
const headersMock = vi.fn();
const whereMock = vi.fn();
const deleteMock = vi.fn(() => ({ where: whereMock }));

vi.mock("next/headers", () => ({
  headers: () => headersMock(),
}));

vi.mock("@/lib/auth", () => ({
  requireSession: () => requireSessionMock(),
  getAuth: () => ({
    api: {
      signOut: (args: unknown) => signOutMock(args),
    },
  }),
}));

vi.mock("@/db/client", () => ({
  getDb: () => ({
    delete: deleteMock,
  }),
}));

describe("DELETE /api/app/account", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    headersMock.mockResolvedValue(new Headers({ cookie: "better-auth.session_token=abc" }));
    signOutMock.mockResolvedValue({ success: true });
    whereMock.mockResolvedValue(undefined);
  });

  it("returns 401 when unauthenticated without signing out or deleting user", async () => {
    requireSessionMock.mockResolvedValue(null);
    const { DELETE } = await import("@/app/api/app/account/route");

    const res = await DELETE();
    expect(res.status).toBe(401);
    expect(signOutMock).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it("signs out Better Auth session and deletes the authenticated user", async () => {
    requireSessionMock.mockResolvedValue({ user: { id: "user-1" } });
    const { DELETE } = await import("@/app/api/app/account/route");

    const res = await DELETE();
    const json = (await res.json()) as { deleted: boolean };

    expect(res.status).toBe(200);
    expect(json).toEqual({ deleted: true });
    expect(signOutMock).toHaveBeenCalledTimes(1);
    expect(deleteMock).toHaveBeenCalledTimes(1);
    expect(whereMock).toHaveBeenCalledTimes(1);
  });
});

