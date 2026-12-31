import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  designPages,
  features,
  prdSections,
  projects,
  tasks,
  users,
} from "@/db/schema";

const {
  mockSelect,
  mockInsert,
  mockUpdate,
  mockDelete,
  mockExecute,
  forUpdateCalls,
} = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockInsert: vi.fn(),
  mockUpdate: vi.fn(),
  mockDelete: vi.fn(),
  mockExecute: vi.fn(),
  forUpdateCalls: [] as Array<{ table: unknown; mode: string }>,
}));

vi.mock("@/db/client", async () => {
  const actual =
    await vi.importActual<typeof import("@/db/client")>("@/db/client");
  return {
    ...actual,
    getDb: vi.fn(),
    withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        select: mockSelect,
        insert: mockInsert,
        update: mockUpdate,
        delete: mockDelete,
        execute: mockExecute,
      }),
  };
});

import { replaceProjectStructureTx } from "@/db/repositories/features-repo";
import { upsertPrdSectionTx } from "@/db/repositories/prd-repo";
import {
  approveProjectGateTx,
  createProjectTx,
} from "@/db/repositories/projects-repo";
import { createManualTaskTx } from "@/db/repositories/tasks-repo";
import { PRD_SECTION_ORDER } from "@/lib/schemas/prd";
import { SYSTEM_FOUNDATION_FEATURE_KEY } from "@/lib/schemas/task";

describe("P1-6 / P1-7 / P1-8: VibeKit row locks, gate prerequisites, PRD stage transition & createManualTaskTx", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    forUpdateCalls.length = 0;
  });

  it("createProjectTx locks users row FOR UPDATE and maps Postgres 23505 to CONFLICT", async () => {
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === users) {
            return {
              limit: () => ({
                for: async (mode: string) => {
                  forUpdateCalls.push({ table, mode });
                  return [{ id: "u-1" }];
                },
              }),
            };
          }
          return Promise.resolve([{ total: 0 }]);
        },
      }),
    }));

    mockInsert.mockImplementation(() => ({
      values: () => ({
        returning: async () => {
          const err = new Error("duplicate key value") as Error & {
            code: string;
          };
          err.code = "23505";
          throw err;
        },
      }),
    }));

    const res = await createProjectTx({
      userId: "u-1",
      idea: "Aplikasi kasir warung kelontong",
    });

    expect(forUpdateCalls).toEqual([{ table: users, mode: "update" }]);
    expect(res).toEqual({ ok: false, code: "CONFLICT" });
  });

  it("approveProjectGateTx rejects skipping stages or approving without prerequisite artifacts", async () => {
    // 1. structure gate on 'idea' stage -> CONFLICT
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return {
              limit: () => ({
                for: async (mode: string) => {
                  forUpdateCalls.push({ table, mode });
                  return [{ id: "proj-1", userId: "u-1", stage: "idea" }];
                },
              }),
            };
          }
          return Promise.resolve([{ total: 0 }]);
        },
      }),
    }));

    const resIdea = await approveProjectGateTx("u-1", "proj-1", "structure");
    expect(forUpdateCalls).toContainEqual({ table: projects, mode: "update" });
    expect(resIdea).toMatchObject({ ok: false, code: "CONFLICT" });

    // 2. execution gate on 'prd' stage (no tasks) -> CONFLICT
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return {
              limit: () => ({
                for: async () => [
                  { id: "proj-1", userId: "u-1", stage: "prd" },
                ],
              }),
            };
          }
          return Promise.resolve([{ total: 0 }]);
        },
      }),
    }));

    const resExec = await approveProjectGateTx("u-1", "proj-1", "execution");
    expect(resExec).toMatchObject({ ok: false, code: "CONFLICT" });
  });

  it("approveProjectGateTx('prd') requires all 7 PRD sections via computePrdCompleteness", async () => {
    // 1. Partial PRD (2/7 sections) -> CONFLICT
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return {
              limit: () => ({
                for: async () => [
                  { id: "proj-1", userId: "u-1", stage: "prd" },
                ],
              }),
            };
          }
          if (table === prdSections) {
            return Promise.resolve([
              { section: "overview" },
              { section: "requirements" },
            ]);
          }
          return Promise.resolve([]);
        },
      }),
    }));

    const partialRes = await approveProjectGateTx("u-1", "proj-1", "prd");
    expect(partialRes).toMatchObject({ ok: false, code: "CONFLICT" });
    if (partialRes && "ok" in partialRes && !partialRes.ok) {
      expect(partialRes.message).toContain("2/7");
    }

    // 2. Complete PRD (all 7 sections) -> returns updated project row
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return {
              limit: () => ({
                for: async () => [
                  { id: "proj-1", userId: "u-1", stage: "prd" },
                ],
              }),
            };
          }
          if (table === prdSections) {
            return Promise.resolve(
              PRD_SECTION_ORDER.map((section) => ({ section })),
            );
          }
          return Promise.resolve([]);
        },
      }),
    }));

    const projectPatches: Array<Record<string, unknown>> = [];
    mockUpdate.mockImplementation((table: unknown) => ({
      set: (patch: Record<string, unknown>) => {
        if (table === projects) projectPatches.push(patch);
        return {
          where: () => ({
            returning: async () => [
              {
                id: "proj-1",
                userId: "u-1",
                stage: "prd",
                prdApprovedAt: new Date("2026-12-01T00:00:00Z"),
              },
            ],
          }),
        };
      },
    }));
    mockInsert.mockImplementation(() => ({
      values: () => ({
        returning: async () => [{ id: 1 }],
      }),
    }));
    mockDelete.mockImplementation(() => ({
      where: async () => [],
    }));

    const completeRes = await approveProjectGateTx("u-1", "proj-1", "prd");
    expect(completeRes).toMatchObject({ id: "proj-1", stage: "prd" });
    expect(projectPatches[0]?.prdApprovedAt).toBeInstanceOf(Date);
  });

  it("upsertPrdSectionTx advances project.stage from structure to prd", async () => {
    const projectPatches: Array<Record<string, unknown>> = [];

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return {
              limit: () => ({
                for: async () => [
                  { id: "proj-1", userId: "u-1", stage: "structure" },
                ],
              }),
            };
          }
          if (table === prdSections) {
            return Object.assign(Promise.resolve([{ section: "overview" }]), {
              limit: async () => [],
            });
          }
          return Promise.resolve([]);
        },
      }),
    }));

    mockInsert.mockImplementation(() => ({
      values: () => ({
        returning: async () => [{ id: 1 }],
      }),
    }));
    mockUpdate.mockImplementation((table: unknown) => ({
      set: (patch: Record<string, unknown>) => {
        if (table === projects) projectPatches.push(patch);
        return { where: async () => [] };
      },
    }));
    mockDelete.mockImplementation(() => ({
      where: async () => [],
    }));

    const res = await upsertPrdSectionTx({
      userId: "u-1",
      projectId: "proj-1",
      section: "overview",
      content: "Overview produk yang lengkap dan jelas untuk aplikasi kasir.",
      updatedBy: "agent",
    });

    expect(res.ok).toBe(true);
    expect(projectPatches[0]).toMatchObject({ stage: "prd" });
  });

  it("createManualTaskTx validates feature_key and design_page_key, persists designVersion, supports T-1000, and advances stage", async () => {
    const insertedTaskValues: Array<Record<string, unknown>> = [];
    const projectUpdates: Array<Record<string, unknown>> = [];

    // 1. Unknown feature_key -> VALIDATION_FAILED
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return {
              limit: () => ({
                for: async () => [
                  { id: "proj-1", userId: "u-1", stage: "prd" },
                ],
              }),
            };
          }
          if (table === features) {
            return Promise.resolve([
              { id: "f-1", parentId: null, key: "kasir" },
            ]);
          }
          return Promise.resolve([]);
        },
      }),
    }));

    const badFeature = await createManualTaskTx({
      userId: "u-1",
      projectId: "proj-1",
      item: {
        title: "Task fitur tidak valid",
        description: "Deskripsi task yang cukup panjang.",
        feature_key: "fitur-hantu",
        phase: 1,
        priority: "medium",
        acceptance_criteria: ["Kriteria valid minimal 5 char"],
        out_of_scope: [],
        depends_on: [],
      },
    });
    expect(badFeature).toMatchObject({
      ok: false,
      code: "VALIDATION_FAILED",
    });

    // 2. Valid feature + design_page_key + T-999 present -> assigns valid 3-digit key (<1000), persists designPageKey/designVersion, advances stage to tasks
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return {
              limit: () => ({
                for: async () => [
                  { id: "proj-1", userId: "u-1", stage: "prd" },
                ],
              }),
            };
          }
          if (table === features) {
            return Promise.resolve([
              { id: "f-1", parentId: null, key: "kasir" },
            ]);
          }
          if (table === tasks) {
            return Promise.resolve([
              { key: "T-999", position: 0, dependsOn: [] },
            ]);
          }
          if (table === designPages) {
            return {
              limit: async () => [{ key: "layar-kasir", version: 3 }],
            };
          }
          return Promise.resolve([]);
        },
      }),
    }));

    mockInsert.mockImplementation((table: unknown) => ({
      values: (vals: Record<string, unknown>) => {
        if (table === tasks) insertedTaskValues.push(vals);
        return {
          returning: async () => [
            table === tasks
              ? { id: "t-new", key: vals.key, ...vals }
              : { id: 1 },
          ],
        };
      },
    }));
    mockUpdate.mockImplementation((table: unknown) => ({
      set: (patch: Record<string, unknown>) => {
        if (table === projects) projectUpdates.push(patch);
        return { where: async () => [] };
      },
    }));
    mockDelete.mockImplementation(() => ({
      where: async () => [],
    }));

    const created = await createManualTaskTx({
      userId: "u-1",
      projectId: "proj-1",
      item: {
        title: "Implementasi layar kasir",
        description: "Membuat UI kasir sesuai DesignKit versi terbaru.",
        feature_key: "kasir",
        phase: 1,
        priority: "high",
        acceptance_criteria: ["Tampilan kasir sesuai desain"],
        out_of_scope: [],
        depends_on: [],
        design_page_key: "layar-kasir",
      },
    });

    expect(created.ok).toBe(true);
    expect(insertedTaskValues[0]?.key).toMatch(/^T-\d{3,4}$/);
    expect(insertedTaskValues[0]).toMatchObject({
      designPageKey: "layar-kasir",
      designVersion: 3,
    });
    expect(projectUpdates[0]).toMatchObject({ stage: "tasks" });
  });

  it("createManualTaskTx allows _foundation without features/sub_feature_key and rejects non-empty sub_feature_key", async () => {
    const insertedTaskValues: Array<Record<string, unknown>> = [];

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return {
              limit: () => ({
                for: async () => [
                  { id: "proj-1", userId: "u-1", stage: "tasks" },
                ],
              }),
            };
          }
          if (table === tasks) {
            return Promise.resolve([]);
          }
          return Promise.resolve([]);
        },
      }),
    }));

    const rejectedWithSub = await createManualTaskTx({
      userId: "u-1",
      projectId: "proj-1",
      item: {
        title: "Setup struktur proyek awal",
        description: "Inisialisasi repositori dan konfigurasi lint/env.",
        feature_key: SYSTEM_FOUNDATION_FEATURE_KEY,
        sub_feature_key: "sub-tidak-sah",
        phase: 1,
        priority: "high",
        acceptance_criteria: ["Struktur fondasi terpasang"],
        out_of_scope: [],
        depends_on: [],
      },
    });
    expect(rejectedWithSub).toMatchObject({
      ok: false,
      code: "VALIDATION_FAILED",
    });

    mockInsert.mockImplementation((table: unknown) => ({
      values: (vals: Record<string, unknown>) => {
        if (table === tasks) insertedTaskValues.push(vals);
        return {
          returning: async () => [
            table === tasks
              ? { id: "t-found", key: vals.key, ...vals }
              : { id: 1 },
          ],
        };
      },
    }));
    mockDelete.mockImplementation(() => ({
      where: async () => [],
    }));

    const createdFoundation = await createManualTaskTx({
      userId: "u-1",
      projectId: "proj-1",
      item: {
        title: "Setup struktur proyek awal",
        description: "Inisialisasi repositori dan konfigurasi lint/env.",
        feature_key: SYSTEM_FOUNDATION_FEATURE_KEY,
        phase: 1,
        priority: "high",
        acceptance_criteria: ["Struktur fondasi terpasang"],
        out_of_scope: [],
        depends_on: [],
      },
    });

    expect(createdFoundation.ok).toBe(true);
    expect(insertedTaskValues[0]).toMatchObject({
      featureKey: SYSTEM_FOUNDATION_FEATURE_KEY,
      subFeatureKey: null,
    });
  });

  it("enforces minimum stage preconditions on createManualTaskTx, user upsertPrdSectionTx, and user replaceProjectStructureTx", async () => {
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
                    stage: "questions",
                    answersSubmittedAt: null,
                  },
                ],
              }),
            };
          }
          return Promise.resolve([]);
        },
      }),
    }));

    const earlyTask = await createManualTaskTx({
      userId: "u-1",
      projectId: "proj-1",
      item: {
        title: "Task terlalu awal",
        description: "Deskripsi minimal sepuluh karakter.",
        feature_key: SYSTEM_FOUNDATION_FEATURE_KEY,
        phase: 1,
        priority: "high",
        acceptance_criteria: ["Kriteria valid"],
        out_of_scope: [],
        depends_on: [],
      },
    });
    expect(earlyTask).toMatchObject({ ok: false, code: "FORBIDDEN_STAGE" });

    const earlyPrd = await upsertPrdSectionTx({
      userId: "u-1",
      projectId: "proj-1",
      section: "overview",
      content: "Konten PRD minimal sepuluh karakter.",
      updatedBy: "user",
    });
    expect(earlyPrd).toMatchObject({ ok: false, code: "FORBIDDEN_STAGE" });

    const earlyStructure = await replaceProjectStructureTx({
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
          sub_features: [],
        },
      ],
    });
    expect(earlyStructure).toMatchObject({ ok: false, code: "FORBIDDEN_STAGE" });
  });
});

