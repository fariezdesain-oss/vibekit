import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  designComments,
  designPages,
  designPageVersions,
  designProjects,
  projects,
  tasks,
} from "@/db/schema";

const { mockSelect, mockExecute, mockInsert, mockUpdate, mockDelete } = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockExecute: vi.fn(),
  mockInsert: vi.fn(),
  mockUpdate: vi.fn(),
  mockDelete: vi.fn(),
}));

vi.mock("@/db/client", () => ({
  getDb: () => ({
    select: mockSelect,
  }),
  withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      select: mockSelect,
      execute: mockExecute,
      insert: mockInsert,
      update: mockUpdate,
      delete: mockDelete,
    }),
}));

import {
  clearDesignPageVersionsTx,
  completeOrReopenDesignTx,
  getDesignPageWithVersions,
  saveDesignPageTx,
  setDesignPageApprovalTx,
} from "@/db/repositories/design-pages-repo";
import { completeTaskTx } from "@/db/repositories/tasks-repo";
import { isTaskGatedByDesign } from "@/core/task-picker";

function extractSqlText(node: unknown): string {
  if (typeof node === "string") return node;
  if (!node || typeof node !== "object") return "";
  const record = node as { value?: unknown; queryChunks?: unknown };
  const parts: string[] = [];
  if (Array.isArray(record.value)) {
    for (const part of record.value) {
      if (typeof part === "string") parts.push(part);
    }
  }
  if (Array.isArray(record.queryChunks)) {
    for (const chunk of record.queryChunks) {
      parts.push(extractSqlText(chunk));
    }
  }
  return parts.join("");
}

describe("Design page lifecycle guards, row locking, and task designStale reset", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects approving a planned page with CONFLICT", async () => {
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return { limit: async () => [{ id: "proj-1" }] };
          }
          if (table === designProjects) {
            return { limit: async () => [{ id: "dp-1", status: "building" }] };
          }
          if (table === designPages) {
            return {
              limit: async () => [
                {
                  id: "page-1",
                  projectId: "proj-1",
                  key: "kasir",
                  status: "planned",
                  html: null,
                },
              ],
            };
          }
          return { limit: async () => [] };
        },
      }),
    }));

    const res = await setDesignPageApprovalTx({
      userId: "u-1",
      projectId: "proj-1",
      pageKey: "kasir",
      action: "approve",
    });

    expect(res).toEqual({
      ok: false,
      code: "CONFLICT",
      message: expect.stringMatching(/drafted|dibuat/i),
    });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("rejects approving a page that still has open comments with CONFLICT", async () => {
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return { limit: async () => [{ id: "proj-1" }] };
          }
          if (table === designProjects) {
            return { limit: async () => [{ id: "dp-1", status: "building" }] };
          }
          if (table === designPages) {
            return {
              limit: async () => [
                {
                  id: "page-1",
                  projectId: "proj-1",
                  key: "kasir",
                  status: "drafted",
                  html: "<main><h1>Kasir</h1><p>Isi halaman kasir warung yang cukup panjang.</p></main>",
                },
              ],
            };
          }
          if (table === designComments) {
            return { limit: async () => [{ id: "comment-1" }] };
          }
          return { limit: async () => [] };
        },
      }),
    }));

    const res = await setDesignPageApprovalTx({
      userId: "u-1",
      projectId: "proj-1",
      pageKey: "kasir",
      action: "approve",
    });

    expect(res).toEqual({
      ok: false,
      code: "CONFLICT",
      message: expect.stringMatching(/komentar/i),
    });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("locks design_pages row with FOR UPDATE before computing nextVersion in saveDesignPageTx", async () => {
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return { limit: async () => [{ id: "proj-1", title: "Kasir" }] };
          }
          if (table === designProjects) {
            return {
              limit: async () => [
                { id: "dp-1", projectId: "proj-1", platform: "web", status: "building" },
              ],
            };
          }
          if (table === designComments) {
            return Promise.resolve([]);
          }
          if (table === designPages) {
            return {
              limit: async () => [
                { id: "page-1", key: "kasir", version: 1, states: [] },
              ],
            };
          }
          return {
            orderBy: () => ({
              offset: async () => [],
            }),
          };
        },
      }),
    }));

    mockExecute.mockResolvedValue({
      rows: [{ id: "page-1", key: "kasir", version: 2, states: [] }],
    });
    mockInsert.mockImplementation(() => ({
      values: () => ({
        returning: async () => [{ id: "ev-1" }],
      }),
    }));
    mockUpdate.mockImplementation(() => ({
      set: () => ({
        where: () => ({
          returning: async () => [
            { id: "page-1", key: "kasir", version: 3, status: "drafted" },
          ],
        }),
      }),
    }));

    const saved = await saveDesignPageTx({
      userId: "u-1",
      projectId: "proj-1",
      pageKey: "kasir",
      rawHtml:
        "<main><h1>Halaman Kasir Warung</h1><p>Daftar produk dan ringkasan pembayaran transaksi harian.</p></main>",
      summary: "Versi terbaru halaman kasir.",
    });

    expect(mockExecute).toHaveBeenCalledTimes(1);
    expect(extractSqlText(mockExecute.mock.calls[0]?.[0])).toContain(
      "FOR UPDATE",
    );
    expect(saved.ok).toBe(true);
    if (saved.ok) {
      expect(saved.version).toBe(3);
    }
  });

  it("preserves existing sandboxCode on open_sandbox revisions when params.sandboxCode is omitted", async () => {
    const existingTsx =
      'export default function App(){ return <main><h1>Kasir</h1></main>; }';
    const insertedValues: Array<Record<string, unknown>> = [];
    const updatedValues: Array<Record<string, unknown>> = [];

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return { limit: async () => [{ id: "proj-1", title: "Kasir" }] };
          }
          if (table === designProjects) {
            return {
              limit: async () => [
                {
                  id: "dp-1",
                  projectId: "proj-1",
                  platform: "web",
                  uiStyle: "custom",
                  tokensOverride: { sandboxMode: "open_sandbox" },
                  status: "building",
                },
              ],
            };
          }
          if (table === designComments) {
            return Promise.resolve([]);
          }
          if (table === designPages) {
            return {
              limit: async () => [
                {
                  id: "page-1",
                  key: "kasir",
                  title: "Kasir",
                  route: "/kasir",
                  purpose: "Kasir harian",
                  status: "revising",
                  states: [],
                  platform: "web",
                },
              ],
            };
          }
          return {
            orderBy: () => ({
              offset: async () => [],
            }),
          };
        },
      }),
    }));

    mockExecute.mockResolvedValue({
      rows: [
        {
          id: "page-1",
          key: "kasir",
          title: "Kasir",
          route: "/kasir",
          purpose: "Kasir harian",
          status: "revising",
          version: 1,
          states: [],
          platform: "web",
          sandbox_code: existingTsx,
        },
      ],
    });
    mockInsert.mockImplementation(() => ({
      values: (vals: Record<string, unknown>) => {
        insertedValues.push(vals);
        return { returning: async () => [{ id: "ev-1" }] };
      },
    }));
    mockUpdate.mockImplementation(() => ({
      set: (vals: Record<string, unknown>) => {
        updatedValues.push(vals);
        return {
          where: () => ({
            returning: async () => [
              {
                id: "page-1",
                key: "kasir",
                version: 2,
                status: "drafted",
                sandboxCode: existingTsx,
              },
            ],
          }),
        };
      },
    }));

    const saved = await saveDesignPageTx({
      userId: "u-1",
      projectId: "proj-1",
      pageKey: "kasir",
      rawHtml:
        "<main><h1>Halaman Kasir Warung</h1><p>Revisi tata letak ringkas dan tombol utama transaksi kasir.</p></main>",
      summary: "Revisi HTML tanpa menghapus kode sandbox.",
    });

    expect(saved.ok).toBe(true);
    expect(insertedValues[0]?.sandboxCode).toBe(existingTsx);
    expect(updatedValues[0]?.sandboxCode).toBe(existingTsx);
  });

  it("keeps designStale=false on matching version and preserves designStale=true when marked stale mid-task", async () => {
    const setPayloads: Array<Record<string, unknown>> = [];

    mockExecute
      .mockResolvedValueOnce({
        rows: [
          {
            id: "t-1",
            key: "T-001",
            status: "in_progress",
            design_page_key: "kasir",
            design_version: 2,
            design_stale: false,
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            id: "t-2",
            key: "T-002",
            status: "in_progress",
            design_page_key: "kasir",
            design_version: 2,
            design_stale: true,
          },
        ],
      });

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

    mockUpdate.mockImplementation((table: unknown) => ({
      set: (payload: Record<string, unknown>) => {
        if (table === tasks) {
          setPayloads.push(payload);
        }
        return {
          where: (/* ... */) => ({
            returning: async () => [
              { id: "t-1", key: "T-001", status: "done", designStale: Boolean(payload.designStale) },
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

    const freshRes = await completeTaskTx({
      userId: "u-1",
      projectId: "proj-1",
      taskKey: "T-001",
      summary: "Menyelaraskan tampilan dengan DesignKit v2.",
      filesChanged: ["src/app/kasir/page.tsx"],
    });

    expect(freshRes.ok).toBe(true);
    expect(setPayloads[0]).toMatchObject({
      status: "done",
      designStale: false,
    });

    const staleMidTaskRes = await completeTaskTx({
      userId: "u-1",
      projectId: "proj-1",
      taskKey: "T-002",
      summary: "Selesai sebelum pembaruan token global ditinjau.",
      filesChanged: ["src/app/kasir/page.tsx"],
    });

    expect(staleMidTaskRes.ok).toBe(true);
    expect(setPayloads[1]).toMatchObject({
      status: "done",
      designStale: true,
    });
  });

  it("returns active page snapshot in getDesignPageWithVersions even after version history is cleared", async () => {
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return { limit: async () => [{ id: "proj-1" }] };
          }
          if (table === designPages) {
            return {
              limit: async () => [
                {
                  id: "page-1",
                  projectId: "proj-1",
                  key: "kasir",
                  version: 3,
                  html: "<main><h1>Kasir Aktif v3</h1></main>",
                  lint: { issues: [] },
                },
              ],
            };
          }
          if (table === designPageVersions) {
            return {
              orderBy: async () => [],
            };
          }
          return { limit: async () => [] };
        },
      }),
    }));

    const activeUnversioned = await getDesignPageWithVersions(
      "u-1",
      "proj-1",
      "kasir",
    );
    expect(activeUnversioned).not.toBeNull();
    expect(activeUnversioned?.version).toBe(3);
    expect(activeUnversioned?.html).toContain("Kasir Aktif v3");
    expect(activeUnversioned?.versions).toEqual([]);

    const activeExplicit = await getDesignPageWithVersions(
      "u-1",
      "proj-1",
      "kasir",
      3,
    );
    expect(activeExplicit?.version).toBe(3);
    expect(activeExplicit?.html).toContain("Kasir Aktif v3");

    const missingOld = await getDesignPageWithVersions(
      "u-1",
      "proj-1",
      "kasir",
      2,
    );
    expect(missingOld).toBeNull();
  });

  it("locks design_pages row with FOR UPDATE in clearDesignPageVersionsTx", async () => {
    const forCalls: string[] = [];
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => ({
          limit: () => ({
            for: async (mode: string) => {
              forCalls.push(`${table === projects ? "projects" : table === designPages ? "design_pages" : "other"}:${mode}`);
              if (table === projects) return [{ id: "proj-1" }];
              if (table === designPages) return [{ id: "page-1" }];
              return [];
            },
          }),
        }),
      }),
    }));
    mockDelete.mockImplementation(() => ({
      where: () => ({
        returning: async () => [{ id: "ver-1" }],
      }),
    }));

    const res = await clearDesignPageVersionsTx({
      userId: "u-1",
      projectId: "proj-1",
      pageKey: "kasir",
    });

    expect(res).toEqual({ ok: true, deletedCount: 1 });
    expect(forCalls).toEqual(["projects:update", "design_pages:update"]);
  });

  it("promotes drafted pages to approved when completing workspace so VibeKit tasks are never deadlocked", async () => {
    const updateCalls: Array<{ table: unknown; values: Record<string, unknown> }> = [];
    mockSelect.mockImplementation((cols?: Record<string, unknown>) => ({
      from: (table: unknown) => {
        if (table === designComments) {
          return {
            innerJoin: () => ({
              where: () => ({
                limit: async () => [],
              }),
            }),
          };
        }
        return {
          where: () => {
            if (table === projects) {
              return { limit: async () => [{ id: "proj-1" }] };
            }
            if (table === designProjects) {
              return {
                limit: async () => [{ id: "dp-1", projectId: "proj-1", status: "building" }],
              };
            }
            if (table === designPages && cols && "id" in cols) {
              return Promise.resolve([
                { id: "page-1", status: "drafted" },
                { id: "page-2", status: "approved" },
              ]);
            }
            return { limit: async () => [] };
          },
        };
      },
    }));
    mockUpdate.mockImplementation((table: unknown) => ({
      set: (values: Record<string, unknown>) => {
        updateCalls.push({ table, values });
        return {
          where: () => ({
            returning: async () => [{ id: "dp-1", status: "done" }],
          }),
        };
      },
    }));
    mockInsert.mockImplementation(() => ({
      values: () => ({
        returning: async () => [{ id: "ev-1" }],
      }),
    }));

    const res = await completeOrReopenDesignTx({
      userId: "u-1",
      projectId: "proj-1",
      action: "complete",
    });

    expect(res.ok).toBe(true);
    expect(
      updateCalls.some(
        (u) => u.table === designPages && u.values.status === "approved" && u.values.claimedAt === null,
      ),
    ).toBe(true);
    expect(
      isTaskGatedByDesign({
        id: "t-1",
        key: "T-001",
        phase: 1,
        priority: "high",
        position: 0,
        status: "todo",
        dependsOn: [],
        retryable: true,
        attempts: 0,
        claimedAt: null,
        designPageKey: "kasir",
        designPageStatus: "approved",
      }),
    ).toBe(false);
  });
});
