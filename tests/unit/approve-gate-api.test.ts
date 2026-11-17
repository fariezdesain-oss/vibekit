import { beforeEach, describe, expect, it, vi } from "vitest";

const requireSessionMock = vi.fn();
const approveProjectGateTxMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireSession: requireSessionMock,
}));

vi.mock("@/db/repositories/projects-repo", () => ({
  approveProjectGateTx: approveProjectGateTxMock,
}));

describe("POST /api/app/projects/[id]/approve", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    requireSessionMock.mockResolvedValue(null);
    const { POST } = await import("@/app/api/app/projects/[id]/approve/route");
    const res = await POST(
      new Request("http://localhost/api/app/projects/p1/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gate: "execution" }),
      }),
      { params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }) },
    );
    expect(res.status).toBe(401);
  });

  it("validates gate name and returns 400 for invalid gate", async () => {
    requireSessionMock.mockResolvedValue({ user: { id: "u-1" } });
    const { POST } = await import("@/app/api/app/projects/[id]/approve/route");
    const res = await POST(
      new Request("http://localhost/api/app/projects/p1/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gate: "unknown" }),
      }),
      { params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }) },
    );
    expect(res.status).toBe(400);
  });

  it("records gate approval and returns 200", async () => {
    const projectId = "11111111-1111-4111-8111-111111111111";
    requireSessionMock.mockResolvedValue({ user: { id: "u-1" } });
    approveProjectGateTxMock.mockResolvedValue({
      id: projectId,
      stage: "tasks",
      executionApprovedAt: new Date().toISOString(),
    });

    const { POST } = await import("@/app/api/app/projects/[id]/approve/route");
    const res = await POST(
      new Request(`http://localhost/api/app/projects/${projectId}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gate: "execution" }),
      }),
      { params: Promise.resolve({ id: projectId }) },
    );
    expect(res.status).toBe(200);
    expect(approveProjectGateTxMock).toHaveBeenCalledWith(
      "u-1",
      projectId,
      "execution",
    );
  });
});
