import { beforeEach, describe, expect, it, vi } from "vitest";
import { designPages, projects, tasks } from "@/db/schema";

const { mockSelect, mockUpdate, mockInsert } = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockUpdate: vi.fn(),
  mockInsert: vi.fn(),
}));

vi.mock("@/db/client", () => ({
  getDb: vi.fn(),
  withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      select: mockSelect,
      update: mockUpdate,
      insert: mockInsert,
    }),
}));

import {
  pickNextEligibleTask,
  type TaskCandidate,
} from "@/core/task-picker";
import { updateManualTaskTx } from "@/db/repositories/tasks-repo";
import { renderAgentRules } from "@/lib/agent-rules";

function makeTask(overrides: Partial<TaskCandidate>): TaskCandidate {
  return {
    id: overrides.key ?? "1",
    key: "T-001",
    phase: 1,
    priority: "medium",
    position: 0,
    status: "todo",
    dependsOn: [],
    claimedAt: null,
    retryable: true,
    attempts: 0,
    ...overrides,
  };
}

describe("Task–DesignKit synchronization rules (§13)", () => {
  const now = new Date("2026-11-19T12:00:00.000Z");

  it("gates UI tasks until their design_page_key is approved while letting non-UI tasks run first", () => {
    const tasks: TaskCandidate[] = [
      makeTask({
        key: "T-001",
        phase: 1,
        priority: "high",
        designPageKey: "layar-kasir",
        designPageStatus: "drafted",
      }),
      makeTask({
        key: "T-002",
        phase: 2,
        priority: "low",
        designPageKey: null,
      }),
    ];

    const picked = pickNextEligibleTask(tasks, now);
    expect(picked.task?.key).toBe("T-002");
  });

  it("returns waiting_design with waitingPages when only gated UI tasks remain", () => {
    const tasks: TaskCandidate[] = [
      makeTask({
        key: "T-001",
        designPageKey: "layar-kasir",
        designPageStatus: "revising",
      }),
      makeTask({
        key: "T-002",
        designPageKey: "daftar-stok",
        designPageStatus: "planned",
      }),
    ];

    expect(pickNextEligibleTask(tasks, now)).toEqual({
      task: null,
      reason: "waiting_design",
      waitingPages: ["layar-kasir", "daftar-stok"],
    });
  });

  it("allows UI task when design page is approved or when design page was deleted (null status)", () => {
    const approvedPick = pickNextEligibleTask(
      [
        makeTask({
          key: "T-001",
          designPageKey: "layar-kasir",
          designPageStatus: "approved",
        }),
      ],
      now,
    );
    expect(approvedPick.task?.key).toBe("T-001");

    const deletedPagePick = pickNextEligibleTask(
      [
        makeTask({
          key: "T-002",
          designPageKey: "halaman-terhapus",
          designPageStatus: null,
        }),
      ],
      now,
    );
    expect(deletedPagePick.task?.key).toBe("T-002");
  });

  it("includes DesignKit rules block (§13.7) in generated agent rules files", () => {
    const { content } = renderAgentRules({
      projectId: "11111111-1111-4111-8111-111111111111",
      projectTitle: "Kasir Warung",
      format: "agents",
    });
    expect(content).toContain("## Desain (DesignKit)");
    expect(content).toContain("get_task_design");
    expect(content).toContain("get_design_status");
    expect(content).toContain("/designkit/connect");
  });
});

describe("updateManualTaskTx design_stale dismiss sync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("syncs designVersion to the latest linked design page version when dismissing design_stale", async () => {
    const setPayloads: Array<Record<string, unknown>> = [];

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
            return Object.assign(Promise.resolve([{ status: "in_progress" }]), {
              limit: async () => [
                { designPageKey: "kasir", designVersion: 1 },
              ],
            });
          }
          if (table === designPages) {
            return { limit: async () => [{ version: 3 }] };
          }
          return { limit: async () => [] };
        },
      }),
    }));

    mockUpdate.mockImplementation(() => ({
      set: (payload: Record<string, unknown>) => {
        setPayloads.push(payload);
        return {
          where: () => ({
            returning: async () => [
              {
                id: "t-1",
                key: "T-001",
                status: "in_progress",
                designPageKey: "kasir",
                designVersion: 3,
                designStale: false,
              },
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

    const res = await updateManualTaskTx({
      userId: "u-1",
      projectId: "proj-1",
      taskKey: "T-001",
      patch: { design_stale: false },
    });

    expect(res.ok).toBe(true);
    expect(setPayloads[0]).toMatchObject({
      designStale: false,
      designVersion: 3,
    });
  });

  it("clears designStale safely even when linked page is deleted or task is unlinked", async () => {
    const setPayloads: Array<Record<string, unknown>> = [];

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
            return Object.assign(Promise.resolve([{ status: "done" }]), {
              limit: async () => [
                { designPageKey: "halaman-dihapus", designVersion: 1 },
              ],
            });
          }
          if (table === designPages) {
            return { limit: async () => [] };
          }
          return { limit: async () => [] };
        },
      }),
    }));

    mockUpdate.mockImplementation(() => ({
      set: (payload: Record<string, unknown>) => {
        setPayloads.push(payload);
        return {
          where: () => ({
            returning: async () => [
              {
                id: "t-2",
                key: "T-002",
                status: "done",
                designPageKey: "halaman-dihapus",
                designVersion: 1,
                designStale: false,
              },
            ],
          }),
        };
      },
    }));

    mockInsert.mockImplementation(() => ({
      values: () => ({
        returning: async () => [{ id: "ev-2" }],
      }),
    }));

    const res = await updateManualTaskTx({
      userId: "u-1",
      projectId: "proj-1",
      taskKey: "T-002",
      patch: { design_stale: false },
    });

    expect(res.ok).toBe(true);
    expect(setPayloads[0]).toEqual({ designStale: false });
  });
});

