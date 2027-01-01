import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockGetDb,
  mockWithTransaction,
  mockSelect,
  mockUpdate,
  mockDelete,
  mockInsert,
} = vi.hoisted(() => ({
  mockGetDb: vi.fn(),
  mockWithTransaction: vi.fn(),
  mockSelect: vi.fn(),
  mockUpdate: vi.fn(),
  mockDelete: vi.fn(),
  mockInsert: vi.fn(),
}));

vi.mock("@/db/client", () => ({
  getDb: mockGetDb,
  withTransaction: mockWithTransaction,
}));

vi.mock("@/db/repositories/events-repo", () => ({
  deleteTaskEventsInTx: vi.fn().mockResolvedValue(undefined),
  recordEventInTx: vi.fn().mockResolvedValue(undefined),
}));

import { sessions, verifications } from "@/db/auth-schema";
import { replaceProjectStructureTx } from "@/db/repositories/features-repo";
import { pruneExpiredOAuthRecords } from "@/db/repositories/oauth/gc";
import { linkTasksToDesignTx } from "@/db/repositories/tasks/mutations";
import { cleanupDeletedTaskReferencesTx } from "@/db/repositories/tasks/shared";
import { designPages, features, projects, tasks } from "@/db/schema";

describe("Wave 8D: scale indexes migration 0029", () => {
  it("contains CREATE INDEX IF NOT EXISTS for all 6 new indexes", () => {
    const sqlPath = path.resolve(
      process.cwd(),
      "drizzle/0029_scale_indexes_and_auth_gc.sql",
    );
    const content = readFileSync(sqlPath, "utf8");
    const expectedIndexes = [
      "tasks_project_design_page_idx",
      "tasks_project_feature_idx",
      "design_comments_page_status_created_idx",
      "oauth_tokens_access_expires_idx",
      "sessions_expires_at_idx",
      "verifications_expires_at_idx",
    ];
    for (const indexName of expectedIndexes) {
      expect(content).toContain(`CREATE INDEX IF NOT EXISTS "${indexName}"`);
    }
  });
});

describe("Wave 8D: Better Auth GC pruning", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deletes expired sessions and verifications and returns counts", async () => {
    const deletedTables: unknown[] = [];
    mockGetDb.mockReturnValue({
      delete: (table: unknown) => {
        deletedTables.push(table);
        return {
          where: () => ({
            returning: async () => {
              if (table === sessions) return [{ id: "s-1" }, { id: "s-2" }];
              if (table === verifications) return [{ id: "v-1" }];
              return [];
            },
          }),
        };
      },
    });

    const summary = await pruneExpiredOAuthRecords(
      new Date("2027-01-01T00:00:00Z"),
    );
    expect(deletedTables).toContain(sessions);
    expect(deletedTables).toContain(verifications);
    expect(summary.deletedSessions).toBe(2);
    expect(summary.deletedVerifications).toBe(1);
  });
});

describe("Wave 8D: set-based SQL UPDATE batching", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockWithTransaction.mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          select: mockSelect,
          update: mockUpdate,
          delete: mockDelete,
          insert: mockInsert,
        }),
    );
  });

  it("cleanupDeletedTaskReferencesTx issues one set-based UPDATE for multiple affected tasks", async () => {
    const updatedTables: unknown[] = [];
    const fakeTx = {
      select: () => ({
        from: () => ({
          where: async () => [
            { id: "t-1", dependsOn: ["T-009", "T-002"] },
            { id: "t-2", dependsOn: ["T-009", "T-003"] },
            { id: "t-3", dependsOn: ["T-004"] },
          ],
        }),
      }),
      update: (table: unknown) => {
        updatedTables.push(table);
        return {
          set: () => ({
            where: async () => [],
          }),
        };
      },
    };

    await cleanupDeletedTaskReferencesTx(
      fakeTx as never,
      "proj-1",
      ["T-009"],
    );
    expect(updatedTables).toEqual([tasks]);
  });

  it("linkTasksToDesignTx issues one set-based UPDATE for multiple valid task links", async () => {
    const updatedTables: unknown[] = [];
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return {
              limit: () => ({
                for: async () => [{ id: "proj-1" }],
              }),
            };
          }
          if (table === tasks) {
            return Promise.resolve([
              { id: "id-1", key: "T-001" },
              { id: "id-2", key: "T-002" },
            ]);
          }
          if (table === designPages) {
            return Promise.resolve([
              { key: "home", version: 2 },
              { key: "checkout", version: 3 },
            ]);
          }
          return Promise.resolve([]);
        },
      }),
    }));
    mockUpdate.mockImplementation((table: unknown) => {
      updatedTables.push(table);
      return {
        set: () => ({
          where: async () => [],
        }),
      };
    });

    const res = await linkTasksToDesignTx({
      userId: "u-1",
      projectId: "proj-1",
      links: [
        { task_key: "T-001", design_page_key: "home" },
        { task_key: "T-002", design_page_key: "checkout" },
      ],
    });
    expect(res).toEqual({ ok: true, linkedCount: 2, failed: [] });
    expect(updatedTables.filter((t) => t === tasks)).toHaveLength(1);
    expect(updatedTables.filter((t) => t === projects)).toHaveLength(1);
  });

  it("replaceProjectStructureTx batches designPages featureKeys and removed sub-feature resets", async () => {
    const updatedTables: unknown[] = [];
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return {
              limit: () => ({
                for: async () => [
                  {
                    id: "proj-1",
                    userId: "u-1",
                    stage: "structure",
                    summary: "Ringkasan",
                    answersSubmittedAt: new Date(),
                    executionApprovedAt: null,
                  },
                ],
              }),
            };
          }
          if (table === features) {
            return Promise.resolve([
              { id: "f-1", parentId: null, key: "kasir" },
              { id: "sf-1", parentId: "f-1", key: "kasir-scan" },
              { id: "sf-2", parentId: "f-1", key: "kasir-nota" },
              { id: "sf-3", parentId: "f-1", key: "kasir-diskon" },
              { id: "f-2", parentId: null, key: "laporan" },
            ]);
          }
          if (table === tasks) {
            return Promise.resolve([]);
          }
          if (table === designPages) {
            return Promise.resolve([
              { id: "dp-1", featureKeys: ["kasir", "laporan"] },
              { id: "dp-2", featureKeys: ["laporan"] },
            ]);
          }
          return Promise.resolve([]);
        },
      }),
    }));
    mockDelete.mockImplementation((table: unknown) => ({
      where: () =>
        table === tasks
          ? { returning: async () => [] }
          : Promise.resolve([]),
    }));
    mockInsert.mockImplementation(() => ({
      values: () => ({
        returning: async () => [{ id: "new-f-1" }],
      }),
    }));
    mockUpdate.mockImplementation((table: unknown) => {
      updatedTables.push(table);
      return {
        set: () => ({
          where: () =>
            Object.assign(Promise.resolve([]), {
              returning: async () => [{ id: "proj-1", stage: "structure" }],
            }),
        }),
      };
    });

    const res = await replaceProjectStructureTx({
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
    expect(res.ok).toBe(true);
    expect(updatedTables.filter((t) => t === designPages)).toHaveLength(1);
    expect(updatedTables.filter((t) => t === tasks)).toHaveLength(1);
  });
});
