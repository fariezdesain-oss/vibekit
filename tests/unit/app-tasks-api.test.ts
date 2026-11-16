import { beforeEach, describe, expect, it, vi } from "vitest";

const requireSessionMock = vi.fn();
const bulkUpdateTaskStatusTxMock = vi.fn();
const createManualTaskTxMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireSession: requireSessionMock,
}));

vi.mock("@/db/repositories/tasks-repo", () => ({
  listTasksForProject: vi.fn(),
  createManualTaskTx: createManualTaskTxMock,
  bulkUpdateTaskStatusTx: bulkUpdateTaskStatusTxMock,
  updateManualTaskTx: vi.fn(),
  deleteManualTaskTx: vi.fn(),
}));

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";

describe("Dashboard /api/app/projects/[id]/tasks routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("supports bulk status update via PATCH", async () => {
    requireSessionMock.mockResolvedValue({ user: { id: "u-1" } });
    bulkUpdateTaskStatusTxMock.mockResolvedValue({ ok: true, updatedCount: 2 });

    const { PATCH } = await import("@/app/api/app/projects/[id]/tasks/route");
    const res = await PATCH(
      new Request(`http://localhost/api/app/projects/${PROJECT_ID}/tasks`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keys: ["T-001", "T-002"], status: "done" }),
      }),
      { params: Promise.resolve({ id: PROJECT_ID }) },
    );
    expect(res.status).toBe(200);
    expect(bulkUpdateTaskStatusTxMock).toHaveBeenCalledWith({
      userId: "u-1",
      projectId: PROJECT_ID,
      keys: ["T-001", "T-002"],
      status: "done",
    });
  });

  it("validates manual task creation payload", async () => {
    requireSessionMock.mockResolvedValue({ user: { id: "u-1" } });
    const { POST } = await import("@/app/api/app/projects/[id]/tasks/route");
    const res = await POST(
      new Request(`http://localhost/api/app/projects/${PROJECT_ID}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "x" }),
      }),
      { params: Promise.resolve({ id: PROJECT_ID }) },
    );
    expect(res.status).toBe(400);
  });
});

