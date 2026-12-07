import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  designComments,
  designPages,
  designProjects,
  designPageVersions,
  designReferences,
  events,
  features,
  projects,
  tasks,
} from "@/db/schema";

const { mockSelect, mockInsert, mockUpdate, mockDelete } = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockInsert: vi.fn(),
  mockUpdate: vi.fn(),
  mockDelete: vi.fn(),
}));

vi.mock("@/db/client", () => ({
  getDb: vi.fn(),
  withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      select: mockSelect,
      insert: mockInsert,
      update: mockUpdate,
      delete: mockDelete,
    }),
}));

import { deleteDesignCommentTx } from "@/db/repositories/design-comments-repo";
import {
  clearDesignPageVersionsTx,
  saveDesignPlanTx,
} from "@/db/repositories/design-pages-repo";
import { deleteDesignProjectTx } from "@/db/repositories/design-projects-repo";
import { replaceProjectStructureTx } from "@/db/repositories/features-repo";
import {
  bulkDeleteTasksTx,
  deleteManualTaskTx,
} from "@/db/repositories/tasks-repo";

describe("Hard-delete cascading & orphan reference cleanup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockInsert.mockImplementation(() => ({
      values: () => ({
        returning: async () => [{ id: "inserted-1" }],
      }),
    }));
  });

  it("hard-deletes tasks of removed parent features, cleans dependsOn, unlinks subFeatureKey, and updates designPages.featureKeys", async () => {
    const deletedTables: unknown[] = [];
    const updatedPayloads: Array<{ table: unknown; payload: Record<string, unknown> }> = [];

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return {
              limit: async () => [
                { id: "proj-1", userId: "u-1", stage: "tasks", summary: null },
              ],
            };
          }
          if (table === features) {
            return Promise.resolve([
              { id: "f-1", parentId: null, key: "kasir" },
              { id: "sf-1", parentId: "f-1", key: "kasir-scan" },
              { id: "sf-2", parentId: "f-1", key: "kasir-nota" },
              { id: "f-2", parentId: null, key: "laporan" },
            ]);
          }
          if (table === tasks) {
            return Promise.resolve([
              { id: "t-1", key: "T-001", status: "todo", dependsOn: ["T-002", "T-003"] },
            ]);
          }
          if (table === designPages) {
            return Promise.resolve([
              { id: "dp-1", featureKeys: ["kasir", "laporan"] },
            ]);
          }
          return Promise.resolve([]);
        },
      }),
    }));

    mockDelete.mockImplementation((table: unknown) => {
      deletedTables.push(table);
      return {
        where: () => {
          if (table === tasks) {
            return {
              returning: async () => [{ key: "T-002" }],
            };
          }
          return Promise.resolve([]);
        },
      };
    });

    mockUpdate.mockImplementation((table: unknown) => ({
      set: (payload: Record<string, unknown>) => {
        updatedPayloads.push({ table, payload });
        return {
          where: () =>
            Object.assign(Promise.resolve([]), {
              returning: async () => [{ id: "proj-1", stage: "tasks" }],
            }),
        };
      },
    }));

    const result = await replaceProjectStructureTx({
      userId: "u-1",
      projectId: "proj-1",
      source: "user",
      features: [
        {
          key: "kasir",
          title: "Kasir",
          description: "Fitur kasir utama.",
          phase: 1,
          priority: "high",
          constraints: [],
          non_goals: [],
          sub_features: [
            { key: "kasir-scan", title: "Scan Barcode", description: "" },
          ],
        },
      ],
    });

    expect(result.ok).toBe(true);
    expect(deletedTables).toContain(features);
    expect(deletedTables).toContain(tasks);
    expect(deletedTables).toContain(events);
    expect(updatedPayloads).toEqual(
      expect.arrayContaining([
        { table: tasks, payload: { dependsOn: ["T-003"] } },
        { table: tasks, payload: { subFeatureKey: null } },
        {
          table: designPages,
          payload: expect.objectContaining({
            featureKeys: ["kasir"],
            updatedAt: expect.any(Date),
          }),
        },
      ]),
    );
  });

  it("supports single and bulk task hard deletion while removing keys from other tasks dependsOn and events", async () => {
    const updatedDependsOn: Array<Record<string, unknown>> = [];
    const deletedTables: unknown[] = [];

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return {
              limit: async () => [{ id: "proj-1", userId: "u-1", stage: "tasks" }],
            };
          }
          if (table === tasks) {
            return Promise.resolve([
              { id: "t-3", status: "todo", dependsOn: ["T-001", "T-002", "T-009"] },
            ]);
          }
          return Promise.resolve([]);
        },
      }),
    }));

    mockDelete.mockImplementation((table: unknown) => {
      deletedTables.push(table);
      return {
        where: () => {
          if (table === tasks) {
            return {
              returning: async () => [{ key: "T-001" }, { key: "T-002" }],
            };
          }
          return Promise.resolve([]);
        },
      };
    });

    mockUpdate.mockImplementation((table: unknown) => ({
      set: (payload: Record<string, unknown>) => {
        if (table === tasks) {
          updatedDependsOn.push(payload);
        }
        return {
          where: () => Promise.resolve([]),
        };
      },
    }));

    const single = await deleteManualTaskTx("u-1", "proj-1", "T-001");
    expect(single).toEqual({ key: "T-001" });

    const bulk = await bulkDeleteTasksTx({
      userId: "u-1",
      projectId: "proj-1",
      keys: ["T-001", "T-002"],
    });
    expect(bulk).toEqual({ ok: true, deletedCount: 2 });
    expect(updatedDependsOn).toContainEqual({ dependsOn: ["T-009"] });
    expect(deletedTables).toContain(events);
  });

  it("resets task design references and clears design events on deleteDesignProjectTx and saveDesignPlanTx, and clears page versions & comment events", async () => {
    const taskUpdates: Array<Record<string, unknown>> = [];
    const deletedTables: unknown[] = [];
    let designProjectStatus: "plan_ready" | "building" = "plan_ready";

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        innerJoin: () => ({
          innerJoin: () => ({
            where: () => ({
              limit: async () => [{ commentId: "c-1", pageId: "page-1" }],
            }),
          }),
        }),
        where: () => {
          if (table === projects) {
            return { limit: async () => [{ id: "proj-1" }] };
          }
          if (table === designProjects) {
            return {
              limit: async () => [
                { id: "dp-proj", projectId: "proj-1", platform: "web", status: designProjectStatus },
              ],
            };
          }
          if (table === designPages) {
            return Object.assign(
              Promise.resolve([
                { key: "beranda", status: "planned" },
                { key: "kasir", status: "planned" },
                { key: "riwayat", status: "planned" },
                { key: "laporan-lama", status: "planned" },
              ]),
              {
                limit: async () => [{ id: "page-1", key: "beranda", version: 2 }],
              },
            );
          }
          if (table === features) {
            return Promise.resolve([
              { key: "kasir", phase: 1, parentId: null },
            ]);
          }
          if (table === designComments) {
            return Promise.resolve([{ total: 0 }]);
          }
          return {
            limit: async () => [],
          };
        },
      }),
    }));

    mockDelete.mockImplementation((table: unknown) => {
      deletedTables.push(table);
      return {
        where: () => ({
          returning: async () => [{ id: "deleted-id" }],
        }),
      };
    });

    mockUpdate.mockImplementation((table: unknown) => ({
      set: (payload: Record<string, unknown>) => {
        if (table === tasks) {
          taskUpdates.push(payload);
        }
        return {
          where: () => ({
            returning: async () => [{ id: "page-1", key: "beranda" }],
          }),
        };
      },
    }));

    const planRes = await saveDesignPlanTx({
      userId: "u-1",
      projectId: "proj-1",
      source: "user",
      pages: [
        {
          key: "beranda",
          title: "Beranda",
          purpose: "Ringkasan.",
          route: "/",
          feature_keys: ["kasir"],
          sections: ["Header"],
          states: ["empty"],
        },
        {
          key: "kasir",
          title: "Kasir",
          purpose: "Transaksi.",
          route: "/kasir",
          feature_keys: ["kasir"],
          sections: ["Form"],
          states: ["empty"],
        },
        {
          key: "riwayat",
          title: "Riwayat",
          purpose: "Riwayat transaksi.",
          route: "/riwayat",
          feature_keys: ["kasir"],
          sections: ["Tabel"],
          states: ["empty"],
        },
      ],
    });
    expect(planRes.ok).toBe(true);
    expect(taskUpdates).toContainEqual({
      designPageKey: null,
      designVersion: null,
      designStale: false,
    });

    const delProj = await deleteDesignProjectTx("u-1", "proj-1");
    expect(delProj).toEqual({ id: "deleted-id" });
    expect(deletedTables).toContain(designReferences);
    expect(deletedTables).toContain(designPages);
    expect(deletedTables).toContain(designProjects);
    expect(deletedTables).toContain(events);

    const clearedVersions = await clearDesignPageVersionsTx({
      userId: "u-1",
      projectId: "proj-1",
      pageKey: "beranda",
    });
    expect(clearedVersions).toEqual({ ok: true, deletedCount: 1 });
    expect(deletedTables).toContain(designPageVersions);

    designProjectStatus = "building";
    const delComment = await deleteDesignCommentTx({
      userId: "u-1",
      projectId: "proj-1",
      commentId: "c-1",
    });
    expect(delComment).toEqual({ deleted: true });
    expect(deletedTables).toContain(designComments);
  });
});
