import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  designFoundations,
  designPages,
  designProjects,
  projects,
  tasks,
} from "@/db/schema";

const { mockSelect, mockExecute, mockUpdate, mockInsert } = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockExecute: vi.fn(),
  mockUpdate: vi.fn(),
  mockInsert: vi.fn(),
}));

vi.mock("@/db/client", () => ({
  getDb: vi.fn(() => ({
    select: mockSelect,
  })),
  withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      select: mockSelect,
      execute: mockExecute,
      update: mockUpdate,
      insert: mockInsert,
    }),
}));

import {
  claimNextTaskTx,
  completeTaskTx,
  failTaskTx,
} from "@/db/repositories/tasks-repo";

describe("P0-5: completeTaskTx, failTaskTx, and claimNextTaskTx designStale & status gates", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("completeTaskTx rejects an unclaimed todo task with CONFLICT", async () => {
    mockSelect.mockImplementation(() => ({
      from: () => ({
        where: () => ({
          limit: async () => [{ id: "proj-1", userId: "u-1", stage: "tasks" }],
        }),
      }),
    }));
    mockExecute.mockResolvedValue({
      rows: [
        {
          id: "t-1",
          key: "T-001",
          status: "todo",
          design_page_key: null,
          design_version: null,
          design_stale: false,
        },
      ],
    });

    const res = await completeTaskTx({
      userId: "u-1",
      projectId: "proj-1",
      taskKey: "T-001",
      summary: "Menyelesaikan task tanpa klaim terlebih dahulu.",
      filesChanged: ["src/app/page.tsx"],
    });

    expect(res).toEqual({
      ok: false,
      code: "CONFLICT",
      currentStatus: "todo",
    });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("failTaskTx rejects a done task with CONFLICT", async () => {
    mockSelect.mockImplementation(() => ({
      from: () => ({
        where: () => ({
          limit: async () => [
            { id: "proj-1", userId: "u-1", stage: "implementation" },
          ],
        }),
      }),
    }));
    mockExecute.mockResolvedValue({
      rows: [{ id: "t-1", key: "T-001", status: "done" }],
    });

    const res = await failTaskTx({
      userId: "u-1",
      projectId: "proj-1",
      taskKey: "T-001",
      reason: "Mencoba menggagalkan task yang sudah selesai.",
      retryable: false,
    });

    expect(res).toEqual({
      ok: false,
      code: "CONFLICT",
      currentStatus: "done",
    });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("failTaskTx clears completedAt/claimedAt/resultSummary on in_progress task", async () => {
    const taskUpdates: Array<Record<string, unknown>> = [];

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return {
              limit: async () => [
                { id: "proj-1", userId: "u-1", stage: "implementation" },
              ],
            };
          }
          if (table === tasks) {
            return Promise.resolve([{ status: "failed" }]);
          }
          return Promise.resolve([]);
        },
      }),
    }));
    mockExecute.mockResolvedValue({
      rows: [{ id: "t-1", key: "T-001", status: "in_progress" }],
    });
    mockUpdate.mockImplementation((table: unknown) => ({
      set: (payload: Record<string, unknown>) => {
        if (table === tasks) {
          taskUpdates.push(payload);
        }
        return {
          where: () => ({
            returning: async () => [{ id: "t-1", key: "T-001", status: "failed", retryable: true }],
          }),
        };
      },
    }));
    mockInsert.mockImplementation(() => ({
      values: () => ({
        returning: async () => [{ id: "ev-1" }],
      }),
    }));

    const res = await failTaskTx({
      userId: "u-1",
      projectId: "proj-1",
      taskKey: "T-001",
      reason: "Environment variabel pembayaran belum disiapkan.",
      retryable: true,
    });

    expect(res.ok).toBe(true);
    expect(taskUpdates[0]).toMatchObject({
      status: "failed",
      completedAt: null,
      claimedAt: null,
      resultSummary: null,
      filesChanged: [],
    });
  });

  it("completeTaskTx preserves designStale=true when design page version advanced mid-task", async () => {
    const taskUpdates: Array<Record<string, unknown>> = [];

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return {
              limit: async () => [
                { id: "proj-1", userId: "u-1", stage: "implementation" },
              ],
            };
          }
          if (table === designPages) {
            return {
              limit: async () => [{ version: 2 }],
            };
          }
          if (table === tasks) {
            return Promise.resolve([{ status: "done" }]);
          }
          return Promise.resolve([]);
        },
      }),
    }));
    mockExecute.mockResolvedValue({
      rows: [
        {
          id: "t-1",
          key: "T-001",
          status: "in_progress",
          design_page_key: "kasir",
          design_version: 1,
          design_stale: true,
        },
      ],
    });
    mockUpdate.mockImplementation((table: unknown) => ({
      set: (payload: Record<string, unknown>) => {
        if (table === tasks) {
          taskUpdates.push(payload);
        }
        return {
          where: () => ({
            returning: async () => [
              { id: "t-1", key: "T-001", status: "done", designStale: true },
            ],
          }),
        };
      },
    }));
    mockInsert.mockImplementation(() => ({
      values: () => ({
        returning: async () => [{ id: "ev-1" }],
      }),
    }));

    const res = await completeTaskTx({
      userId: "u-1",
      projectId: "proj-1",
      taskKey: "T-001",
      summary: "Implementasi UI kasir v1 selesai.",
      filesChanged: ["src/app/kasir/page.tsx"],
    });

    expect(res.ok).toBe(true);
    expect(taskUpdates[0]).toMatchObject({
      status: "done",
      designStale: true,
    });
  });

  it("completeTaskTx preserves designStale=true from global token updates on _foundation and unchanged-version pages", async () => {
    const taskUpdates: Array<Record<string, unknown>> = [];

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return {
              limit: async () => [
                { id: "proj-1", userId: "u-1", stage: "implementation" },
              ],
            };
          }
          if (table === designPages) {
            return {
              limit: async () => [{ version: 1 }],
            };
          }
          if (table === tasks) {
            return Promise.resolve([{ status: "done" }]);
          }
          return Promise.resolve([]);
        },
      }),
    }));
    mockUpdate.mockImplementation((table: unknown) => ({
      set: (payload: Record<string, unknown>) => {
        if (table === tasks) {
          taskUpdates.push(payload);
        }
        return {
          where: () => ({
            returning: async () => [
              { id: "t-1", key: "T-001", status: "done", designStale: true },
            ],
          }),
        };
      },
    }));
    mockInsert.mockImplementation(() => ({
      values: () => ({
        returning: async () => [{ id: "ev-1" }],
      }),
    }));

    mockExecute.mockResolvedValueOnce({
      rows: [
        {
          id: "t-1",
          key: "T-001",
          status: "in_progress",
          design_page_key: null,
          design_version: null,
          design_stale: true,
        },
      ],
    });
    const foundationRes = await completeTaskTx({
      userId: "u-1",
      projectId: "proj-1",
      taskKey: "T-001",
      summary: "Setup tema global selesai.",
      filesChanged: ["src/app/globals.css"],
    });
    expect(foundationRes.ok).toBe(true);
    expect(taskUpdates[0]).toMatchObject({
      status: "done",
      designStale: true,
    });

    mockExecute.mockResolvedValueOnce({
      rows: [
        {
          id: "t-2",
          key: "T-002",
          status: "in_progress",
          design_page_key: "kasir",
          design_version: 1,
          design_stale: true,
        },
      ],
    });
    const linkedRes = await completeTaskTx({
      userId: "u-1",
      projectId: "proj-1",
      taskKey: "T-002",
      summary: "Halaman kasir selesai dengan token sebelumnya.",
      filesChanged: ["src/app/kasir/page.tsx"],
    });
    expect(linkedRes.ok).toBe(true);
    expect(taskUpdates[1]).toMatchObject({
      status: "done",
      designStale: true,
    });
  });

  it("claimNextTaskTx resets designStale=false when claiming with latest design version", async () => {
    const taskUpdates: Array<Record<string, unknown>> = [];

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => {
        if (table === projects) {
          return {
            where: () => ({
              limit: async () => [
                {
                  id: "proj-1",
                  userId: "u-1",
                  title: "Kasir",
                  stage: "implementation",
                  executionApprovedAt: new Date(),
                },
              ],
            }),
          };
        }
        if (table === designProjects) {
          return {
            where: () => ({
              limit: async () => [
                {
                  id: "dp-1",
                  projectId: "proj-1",
                  platform: "web",
                  foundationSlug: "netral-bersih",
                  uiStyle: "neo-brutalism",
                  tokensOverride: null,
                  designNotes: null,
                },
              ],
            }),
          };
        }
        if (table === designPages) {
          return {
            where: () => ({
              orderBy: async () => [
                {
                  id: "p-1",
                  key: "kasir",
                  title: "Kasir",
                  route: "/kasir",
                  sections: ["Header"],
                  states: ["empty"],
                  status: "approved",
                  version: 2,
                  html: "<main>v2</main>",
                  position: 0,
                },
              ],
            }),
          };
        }
        if (table === designFoundations) {
          return {
            where: () => ({
              orderBy: async () => [],
            }),
          };
        }
        return {
          where: async () => [],
        };
      },
    }));

    mockExecute.mockResolvedValue({
      rows: [
        {
          id: "t-1",
          project_id: "proj-1",
          key: "T-001",
          title: "Update halaman kasir",
          description: "Detail",
          feature_key: "kasir",
          sub_feature_key: null,
          phase: 1,
          priority: "high",
          status: "failed",
          depends_on: [],
          acceptance_criteria: ["Done"],
          claimed_at: null,
          attempts: 1,
          retryable: true,
          design_page_key: "kasir",
          design_version: 1,
          design_stale: true,
        },
      ],
    });

    mockUpdate.mockImplementation((table: unknown) => ({
      set: (payload: Record<string, unknown>) => {
        if (table === tasks) {
          taskUpdates.push(payload);
        }
        return {
          where: () => ({
            returning: async () => [
              { id: "t-1", key: "T-001", status: "in_progress", attempts: 2 },
            ],
          }),
        };
      },
    }));

    mockInsert.mockImplementation(() => ({
      values: () => ({
        returning: async () => [{ id: "ev-1" }],
      }),
    }));

    const res = await claimNextTaskTx("u-1", "proj-1");
    expect(res.ok).toBe(true);
    expect(taskUpdates[0]).toMatchObject({
      status: "in_progress",
      designVersion: 2,
      designStale: false,
    });
  });
});

