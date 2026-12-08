import { beforeEach, describe, expect, it, vi } from "vitest";

const requireSessionMock = vi.fn();
const bulkUpdateTaskStatusTxMock = vi.fn();
const bulkDeleteTasksTxMock = vi.fn();
const createManualTaskTxMock = vi.fn();
const updateManualTaskTxMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireSession: requireSessionMock,
}));

vi.mock("@/db/repositories/tasks-repo", () => ({
  listTasksForProject: vi.fn(),
  createManualTaskTx: createManualTaskTxMock,
  bulkUpdateTaskStatusTx: bulkUpdateTaskStatusTxMock,
  bulkDeleteTasksTx: bulkDeleteTasksTxMock,
  updateManualTaskTx: updateManualTaskTxMock,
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

  it("returns 409 CONFLICT when manual task key already exists", async () => {
    requireSessionMock.mockResolvedValue({ user: { id: "u-1" } });
    createManualTaskTxMock.mockResolvedValue({
      ok: false,
      code: "CONFLICT",
      message: 'Key task "T-001" sudah digunakan.',
    });

    const { POST } = await import("@/app/api/app/projects/[id]/tasks/route");
    const res = await POST(
      new Request(`http://localhost/api/app/projects/${PROJECT_ID}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "T-001",
          title: "Task manual dengan key duplikat",
          description: "Deskripsi lengkap minimal 10 karakter.",
          feature_key: "layar-kasir",
          phase: 1,
          priority: "high",
          acceptance_criteria: ["Kriteria penerimaan valid"],
        }),
      }),
      { params: Promise.resolve({ id: PROJECT_ID }) },
    );
    expect(res.status).toBe(409);
    const json = (await res.json()) as { error?: { code?: string } };
    expect(json.error?.code).toBe("CONFLICT");
  });

  it("returns 400 VALIDATION_FAILED on empty PATCH body or invalid manual task dependencies", async () => {
    requireSessionMock.mockResolvedValue({ user: { id: "u-1" } });
    const { PATCH: patchTask } = await import(
      "@/app/api/app/projects/[id]/tasks/[key]/route"
    );

    const emptyPatchRes = await patchTask(
      new Request(`http://localhost/api/app/projects/${PROJECT_ID}/tasks/T-001`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ id: PROJECT_ID, key: "T-001" }) },
    );
    expect(emptyPatchRes.status).toBe(400);

    createManualTaskTxMock.mockResolvedValue({
      ok: false,
      code: "VALIDATION_FAILED",
      message: 'Dependensi "T-999" tidak ditemukan di project ini.',
    });
    const { POST } = await import("@/app/api/app/projects/[id]/tasks/route");
    const badDepRes = await POST(
      new Request(`http://localhost/api/app/projects/${PROJECT_ID}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Task manual dengan dependensi invalid",
          description: "Deskripsi lengkap minimal 10 karakter.",
          feature_key: "layar-kasir",
          phase: 1,
          priority: "high",
          acceptance_criteria: ["Kriteria penerimaan valid"],
          depends_on: ["T-999"],
        }),
      }),
      { params: Promise.resolve({ id: PROJECT_ID }) },
    );
    expect(badDepRes.status).toBe(400);
  });

  it("supports bulk task hard delete via DELETE", async () => {
    requireSessionMock.mockResolvedValue({ user: { id: "u-1" } });
    bulkDeleteTasksTxMock.mockResolvedValue({ ok: true, deletedCount: 2 });

    const { DELETE } = await import("@/app/api/app/projects/[id]/tasks/route");
    const res = await DELETE(
      new Request(`http://localhost/api/app/projects/${PROJECT_ID}/tasks`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keys: ["T-001", "T-002"] }),
      }),
      { params: Promise.resolve({ id: PROJECT_ID }) },
    );
    expect(res.status).toBe(200);
    expect(bulkDeleteTasksTxMock).toHaveBeenCalledWith({
      userId: "u-1",
      projectId: PROJECT_ID,
      keys: ["T-001", "T-002"],
    });
  });

  it("forwards design_page_key, phase, priority, and depends_on on PATCH /tasks/[key]", async () => {
    requireSessionMock.mockResolvedValue({ user: { id: "u-1" } });
    updateManualTaskTxMock.mockResolvedValueOnce({
      ok: true,
      task: {
        key: "T-001",
        phase: 2,
        priority: "high",
        dependsOn: ["T-000"],
        designPageKey: "layar-kasir",
        designVersion: 1,
        designStale: false,
      },
    });

    const { PATCH } = await import(
      "@/app/api/app/projects/[id]/tasks/[key]/route"
    );
    const res = await PATCH(
      new Request(`http://localhost/api/app/projects/${PROJECT_ID}/tasks/T-001`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          design_page_key: "layar-kasir",
          phase: 2,
          priority: "high",
          depends_on: ["T-000"],
        }),
      }),
      { params: Promise.resolve({ id: PROJECT_ID, key: "T-001" }) },
    );

    expect(res.status).toBe(200);
    expect(updateManualTaskTxMock).toHaveBeenCalledWith({
      userId: "u-1",
      projectId: PROJECT_ID,
      taskKey: "T-001",
      patch: {
        design_page_key: "layar-kasir",
        phase: 2,
        priority: "high",
        depends_on: ["T-000"],
      },
    });
  });

  it("returns 409 FORBIDDEN_STAGE when creating task before prd stage", async () => {
    requireSessionMock.mockResolvedValue({ user: { id: "u-1" } });
    createManualTaskTxMock.mockResolvedValue({
      ok: false,
      code: "FORBIDDEN_STAGE",
      message: "Task baru hanya dapat dibuat setelah project memasuki tahap PRD.",
    });

    const { POST } = await import("@/app/api/app/projects/[id]/tasks/route");
    const res = await POST(
      new Request(`http://localhost/api/app/projects/${PROJECT_ID}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Task terlalu awal",
          description: "Deskripsi minimal sepuluh karakter.",
          feature_key: "layar-kasir",
          phase: 1,
          priority: "high",
          acceptance_criteria: ["Kriteria penerimaan valid"],
        }),
      }),
      { params: Promise.resolve({ id: PROJECT_ID }) },
    );
    expect(res.status).toBe(409);
    const json = (await res.json()) as { error?: { code?: string } };
    expect(json.error?.code).toBe("FORBIDDEN_STAGE");
  });
});

