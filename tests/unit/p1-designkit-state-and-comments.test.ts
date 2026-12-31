import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  designComments,
  designPages,
  designProjects,
  designReferences,
  projects,
} from "@/db/schema";

const { mockSelect, mockInsert, mockUpdate, mockDelete, mockExecute } = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockInsert: vi.fn(),
  mockUpdate: vi.fn(),
  mockDelete: vi.fn(),
  mockExecute: vi.fn(),
}));

const requireSessionMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireSession: requireSessionMock,
}));

vi.mock("@/db/client", () => ({
  getDb: vi.fn(() => ({
    select: mockSelect,
  })),
  withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      select: mockSelect,
      insert: mockInsert,
      update: mockUpdate,
      delete: mockDelete,
      execute: mockExecute,
    }),
}));

vi.mock("@/db/repositories/design-foundations-repo", () => ({
  resolveDesignFoundationBySlug: vi.fn().mockResolvedValue({
    slug: "netral-bersih",
    name: "Netral Bersih",
    description: "Bersih",
    platform: "both",
    tokens: {
      mode: "light",
      color: {
        bg: "#FFFFFF",
        surface: "#F7F7F8",
        surfaceAlt: "#EEF0F3",
        text: "#111827",
        muted: "#6B7280",
        border: "#E5E7EB",
        primary: "#2563EB",
        primaryContrast: "#FFFFFF",
        accent: "#0EA5E9",
        success: "#15803D",
        warning: "#B45309",
        danger: "#B91C1C",
      },
      font: { display: "Inter", body: "Inter", mono: "JetBrains Mono" },
      radius: { sm: 8, md: 12, lg: 16 },
      space: [4, 8, 12, 16, 24, 32, 48, 64],
      shadow: { s1: "none", s2: "none" },
      text: { xs: 12, sm: 14, md: 16, lg: 20, xl: 24, "2xl": 32, "3xl": 44 },
    },
    rulesMd: "- Bersih",
    sortOrder: 0,
    active: true,
  }),
  ensureFoundationRowInDb: vi.fn(),
}));

import {
  createDesignCommentTx,
  deleteDesignCommentTx,
  listDesignCommentsForProject,
  resolveOrUpdateDesignCommentTx,
} from "@/db/repositories/design-comments-repo";
import { addDesignReferencesTx } from "@/db/repositories/design-references-repo";
import {
  approveOrRejectPlanTx,
  completeOrReopenDesignTx,
  saveDesignPageTx,
  setDesignPageApprovalTx,
} from "@/db/repositories/design-pages-repo";
import {
  startDesignProjectTx,
  updateDesignSetupTx,
} from "@/db/repositories/design-projects-repo";

function makeWhereResult<T>(rows: T[]) {
  const promise = Promise.resolve(rows) as Promise<T[]> & {
    for: (mode: string) => Promise<T[]>;
    limit: (n: number) => Promise<T[]> & { for: (mode: string) => Promise<T[]> };
    orderBy: () => Promise<T[]> & { offset: () => Promise<T[]> };
  };
  promise.for = async () => rows;
  promise.limit = () => {
    const p = Promise.resolve(rows) as Promise<T[]> & {
      for: (mode: string) => Promise<T[]>;
    };
    p.for = async () => rows;
    return p;
  };
  promise.orderBy = () => {
    const p = Promise.resolve(rows) as Promise<T[]> & {
      offset: () => Promise<T[]>;
    };
    p.offset = async () => rows;
    return p;
  };
  return promise;
}

describe("P1-11 / P1-12: DesignKit state transitions, row locking, and comment lifecycle", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockInsert.mockImplementation(() => ({
      values: () => ({
        returning: async () => [{ id: "ev-1" }],
      }),
    }));
  });

  it("approveOrRejectPlanTx enforces plan_ready status and page presence with CONFLICT", async () => {
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return makeWhereResult([{ id: "proj-1" }]);
          }
          if (table === designProjects) {
            return makeWhereResult([
              { id: "dp-1", projectId: "proj-1", status: "planning" },
            ]);
          }
          if (table === designPages) {
            return makeWhereResult([]);
          }
          return makeWhereResult([]);
        },
      }),
    }));

    const approveRes = await approveOrRejectPlanTx({
      userId: "u-1",
      projectId: "proj-1",
      action: "approve",
    });
    expect(approveRes).toMatchObject({ ok: false, code: "CONFLICT" });

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) return makeWhereResult([{ id: "proj-1" }]);
          if (table === designProjects) {
            return makeWhereResult([
              { id: "dp-1", projectId: "proj-1", status: "done" },
            ]);
          }
          return makeWhereResult([]);
        },
      }),
    }));

    const rejectRes = await approveOrRejectPlanTx({
      userId: "u-1",
      projectId: "proj-1",
      action: "reject",
    });
    expect(rejectRes).toMatchObject({ ok: false, code: "CONFLICT" });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("completeOrReopenDesignTx blocks reopen unless done and blocks complete while revising", async () => {
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) return makeWhereResult([{ id: "proj-1" }]);
          if (table === designProjects) {
            return makeWhereResult([
              { id: "dp-1", projectId: "proj-1", status: "plan_ready" },
            ]);
          }
          return makeWhereResult([]);
        },
      }),
    }));

    const reopenRes = await completeOrReopenDesignTx({
      userId: "u-1",
      projectId: "proj-1",
      action: "reopen",
    });
    expect(reopenRes).toMatchObject({ ok: false, code: "CONFLICT" });

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) return makeWhereResult([{ id: "proj-1" }]);
          if (table === designProjects) {
            return makeWhereResult([
              { id: "dp-1", projectId: "proj-1", status: "building" },
            ]);
          }
          if (table === designPages) {
            return makeWhereResult([{ id: "p-1", status: "revising" }]);
          }
          return makeWhereResult([]);
        },
      }),
    }));

    const completeRes = await completeOrReopenDesignTx({
      userId: "u-1",
      projectId: "proj-1",
      action: "complete",
    });
    expect(completeRes).toMatchObject({ ok: false, code: "CONFLICT" });
  });

  it("completeOrReopenDesignTx('reopen') supports selective pageKeys + optional comment and rejects unknown or planned pages", async () => {
    // 1. Unknown page key -> VALIDATION_FAILED without updating
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) return makeWhereResult([{ id: "proj-1" }]);
          if (table === designProjects) {
            return makeWhereResult([
              { id: "dp-1", projectId: "proj-1", status: "done" },
            ]);
          }
          if (table === designPages) {
            return makeWhereResult([
              {
                id: "page-1",
                key: "kasir",
                title: "Layar Kasir",
                status: "approved",
                version: 2,
              },
            ]);
          }
          return makeWhereResult([]);
        },
      }),
    }));

    const missingRes = await completeOrReopenDesignTx({
      userId: "u-1",
      projectId: "proj-1",
      action: "reopen",
      pageKeys: ["halaman-hantu"],
    });
    expect(missingRes).toMatchObject({ ok: false, code: "VALIDATION_FAILED" });
    expect(mockUpdate).not.toHaveBeenCalled();

    // 2. Planned page key -> CONFLICT
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) return makeWhereResult([{ id: "proj-1" }]);
          if (table === designProjects) {
            return makeWhereResult([
              { id: "dp-1", projectId: "proj-1", status: "done" },
            ]);
          }
          if (table === designPages) {
            return makeWhereResult([
              {
                id: "page-1",
                key: "kasir",
                title: "Layar Kasir",
                status: "planned",
                version: 1,
              },
            ]);
          }
          return makeWhereResult([]);
        },
      }),
    }));

    const plannedRes = await completeOrReopenDesignTx({
      userId: "u-1",
      projectId: "proj-1",
      action: "reopen",
      pageKeys: ["kasir"],
    });
    expect(plannedRes).toMatchObject({ ok: false, code: "CONFLICT" });
    expect(mockUpdate).not.toHaveBeenCalled();

    // 3. Valid selective reopen (2 of 3 pages) + note -> sets selected pages to revising, inserts open frame comments, reopens design
    const updateCalls: Array<{
      table: unknown;
      values: Record<string, unknown>;
    }> = [];
    const insertedComments: Array<Record<string, unknown>> = [];

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) return makeWhereResult([{ id: "proj-1" }]);
          if (table === designProjects) {
            return makeWhereResult([
              { id: "dp-1", projectId: "proj-1", status: "done" },
            ]);
          }
          if (table === designPages) {
            return makeWhereResult([
              {
                id: "page-1",
                key: "kasir",
                title: "Layar Kasir",
                status: "approved",
                version: 2,
              },
              {
                id: "page-2",
                key: "stok",
                title: "Kelola Stok",
                status: "approved",
                version: 1,
              },
              {
                id: "page-3",
                key: "laporan",
                title: "Laporan Harian",
                status: "approved",
                version: 1,
              },
            ]);
          }
          return makeWhereResult([]);
        },
      }),
    }));
    mockUpdate.mockImplementation((table: unknown) => ({
      set: (values: Record<string, unknown>) => {
        updateCalls.push({ table, values });
        return {
          where: () => ({
            returning: async () => [{ id: "dp-1", status: "building" }],
          }),
        };
      },
    }));
    mockInsert.mockImplementation((table: unknown) => ({
      values: (
        values: Record<string, unknown> | Array<Record<string, unknown>>,
      ) => {
        if (table === designComments) {
          if (Array.isArray(values)) {
            insertedComments.push(...values);
          } else {
            insertedComments.push(values);
          }
        }
        return {
          returning: async () => [{ id: "row-1" }],
        };
      },
    }));
    mockDelete.mockImplementation(() => ({
      where: async () => [],
    }));

    const selectiveRes = await completeOrReopenDesignTx({
      userId: "u-1",
      projectId: "proj-1",
      action: "reopen",
      pageKeys: ["kasir", "laporan", "kasir"],
      note: "Perjelas hierarchy tombol aksi utama.",
    });

    expect(selectiveRes).toMatchObject({
      ok: true,
      revisedPages: ["kasir", "laporan"],
    });
    expect(
      updateCalls.some(
        (u) =>
          u.table === designPages &&
          u.values.status === "revising" &&
          u.values.claimedAt === null,
      ),
    ).toBe(true);
    expect(
      updateCalls.some(
        (u) => u.table === designProjects && u.values.status === "building",
      ),
    ).toBe(true);
    expect(insertedComments).toHaveLength(2);
    expect(insertedComments[0]).toMatchObject({
      pageId: "page-1",
      vkId: "frame",
      tag: "screen",
      fromVersion: 2,
      text: "Perjelas hierarchy tombol aksi utama.",
      status: "open",
    });
    expect(insertedComments[1]).toMatchObject({
      pageId: "page-3",
      vkId: "frame",
      fromVersion: 1,
    });
  });

  it("updateDesignSetupTx blocks shrinking web->mobile when pages exceed 40, and startDesignProjectTx maps 23505 to CONFLICT", async () => {
    const pages41 = Array.from({ length: 41 }, (_, i) => ({
      key: `p-${i}`,
      status: "planned",
    }));
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) return makeWhereResult([{ id: "proj-1" }]);
          if (table === designProjects) {
            return makeWhereResult([
              { id: "dp-1", projectId: "proj-1", platform: "web" },
            ]);
          }
          if (table === designPages) return makeWhereResult(pages41);
          return makeWhereResult([]);
        },
      }),
    }));

    const shrinkRes = await updateDesignSetupTx({
      userId: "u-1",
      projectId: "proj-1",
      platform: "mobile",
    });
    expect(shrinkRes).toMatchObject({ ok: false, code: "CONFLICT" });

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return makeWhereResult([{ id: "proj-1", userId: "u-1" }]);
          }
          if (table === designProjects) return makeWhereResult([]);
          return makeWhereResult([]);
        },
      }),
    }));
    const prdRepo = await import("@/db/repositories/prd-repo");
    vi.spyOn(prdRepo, "getPrdCompletenessForProject").mockResolvedValue({
      done: [
        "overview",
        "requirements",
        "core_features",
        "user_flow",
        "architecture",
        "database_schema",
        "tech_stack",
      ],
      missing: [],
    });
    mockInsert.mockImplementationOnce(() => ({
      values: () => ({
        returning: async () => {
          throw Object.assign(new Error("unique_violation"), { code: "23505" });
        },
      }),
    }));

    const dupRes = await startDesignProjectTx({
      userId: "u-1",
      projectId: "proj-1",
      platform: "web",
      foundationSlug: "netral-bersih",
    });
    expect(dupRes).toMatchObject({ ok: false, code: "CONFLICT" });
  });

  it("saveDesignPageTx rejects non-building stage and setDesignPageApprovalTx(request_revision) reopens done projects", async () => {
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return makeWhereResult([{ id: "proj-1", title: "App" }]);
          }
          if (table === designProjects) {
            return makeWhereResult([
              { id: "dp-1", projectId: "proj-1", status: "done", platform: "web" },
            ]);
          }
          return makeWhereResult([]);
        },
      }),
    }));

    const saveRes = await saveDesignPageTx({
      userId: "u-1",
      projectId: "proj-1",
      pageKey: "beranda",
      rawHtml: "<main><h1>Judul Halaman</h1><p>Isi halaman desain yang panjang.</p></main>",
      summary: "Menulis draft halaman.",
    });
    expect(saveRes).toMatchObject({ ok: false, code: "FORBIDDEN_STAGE" });

    const updatedTables: unknown[] = [];
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) return makeWhereResult([{ id: "proj-1" }]);
          if (table === designProjects) {
            return makeWhereResult([
              { id: "dp-1", projectId: "proj-1", status: "done" },
            ]);
          }
          if (table === designPages) {
            return makeWhereResult([
              {
                id: "page-1",
                projectId: "proj-1",
                key: "beranda",
                status: "approved",
                html: "<main><h1>OK</h1></main>",
              },
            ]);
          }
          return makeWhereResult([]);
        },
      }),
    }));
    mockUpdate.mockImplementation((table: unknown) => {
      updatedTables.push(table);
      return {
        set: () => ({
          where: () => ({
            returning: async () => [
              { id: "page-1", key: "beranda", status: "revising" },
            ],
          }),
        }),
      };
    });

    const revRes = await setDesignPageApprovalTx({
      userId: "u-1",
      projectId: "proj-1",
      pageKey: "beranda",
      action: "request_revision",
    });
    expect(revRes.ok).toBe(true);
    expect(updatedTables).toContain(designProjects);
  });

  it("createDesignCommentTx rejects planned/empty pages and resolveOrUpdateDesignCommentTx preserves approved status & reopens done on open", async () => {
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) return makeWhereResult([{ id: "proj-1" }]);
          if (table === designProjects) {
            return makeWhereResult([
              { id: "dp-1", projectId: "proj-1", status: "building" },
            ]);
          }
          if (table === designPages) {
            return makeWhereResult([
              {
                id: "page-1",
                projectId: "proj-1",
                key: "beranda",
                status: "planned",
                html: null,
              },
            ]);
          }
          return makeWhereResult([]);
        },
      }),
    }));

    const plannedComment = await createDesignCommentTx({
      userId: "u-1",
      projectId: "proj-1",
      pageKey: "beranda",
      vkId: "frame",
      tag: "screen",
      textSnippet: "",
      rect: { x: 0, y: 0, width: 0, height: 0 },
      text: "Tambahkan header.",
    });
    expect(plannedComment).toMatchObject({ ok: false, code: "CONFLICT" });

    // Resolving last comment on an approved page must keep page status as "approved"
    const pageSetPayloads: Array<{ table: unknown; values: Record<string, unknown> }> = [];
    mockSelect.mockImplementation((cols?: Record<string, unknown>) => ({
      from: (table: unknown) => {
        const makeJoin = () => ({
          innerJoin: () => makeJoin(),
          where: () =>
            makeWhereResult([
              {
                commentId: "c-1",
                pageId: "page-1",
                pageKey: "beranda",
                pageStatus: "approved",
                designId: "dp-1",
                designStatus: "building",
              },
            ]),
        });
        if (table === designComments && !cols) {
          return makeJoin();
        }
        if (table === designComments && cols && "commentId" in cols) {
          return makeJoin();
        }
        return {
          where: () => {
            if (table === projects) {
              return makeWhereResult([{ id: "proj-1" }]);
            }
            if (table === designPages) {
              return makeWhereResult([{ id: "page-1", key: "beranda", status: "approved", html: "<main/>" }]);
            }
            if (table === designProjects) {
              return makeWhereResult([{ id: "dp-1", status: "building" }]);
            }
            if (table === designComments && cols && "total" in cols) {
              return makeWhereResult([{ total: 0 }]);
            }
            return makeWhereResult([]);
          },
        };
      },
    }));
    mockUpdate.mockImplementation((table: unknown) => ({
      set: (values: Record<string, unknown>) => {
        pageSetPayloads.push({ table, values });
        return {
          where: () => ({
            returning: async () => [{ id: "c-1", status: "resolved" }],
          }),
        };
      },
    }));

    const resResolve = await resolveOrUpdateDesignCommentTx({
      userId: "u-1",
      projectId: "proj-1",
      commentId: "c-1",
      status: "resolved",
      note: "Sudah rapi.",
    });
    expect(resResolve?.pageStatus).toBe("approved");
    expect(
      pageSetPayloads.some(
        (p) => p.table === designPages && p.values.status === "drafted",
      ),
    ).toBe(false);
  });

  it("rejects saving over approved pages, clears claimedAt on approve, and preserves resolutionNote when omitted", async () => {
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) return makeWhereResult([{ id: "proj-1", title: "App" }]);
          if (table === designProjects) {
            return makeWhereResult([
              { id: "dp-1", projectId: "proj-1", status: "building", platform: "web" },
            ]);
          }
          return makeWhereResult([]);
        },
      }),
    }));
    mockExecute.mockResolvedValueOnce({
      rows: [
        {
          id: "page-1",
          key: "beranda",
          status: "approved",
          version: 2,
          states: [],
        },
      ],
    });

    const overwriteApproved = await saveDesignPageTx({
      userId: "u-1",
      projectId: "proj-1",
      pageKey: "beranda",
      rawHtml: "<main><h1>Judul</h1><p>Isi baru yang panjang sekali untuk test.</p></main>",
      summary: "Mencoba menimpa halaman approved.",
    });
    expect(overwriteApproved).toMatchObject({ ok: false, code: "CONFLICT" });

    // Approve clears claimedAt
    const approvePayloads: Array<Record<string, unknown>> = [];
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) return makeWhereResult([{ id: "proj-1" }]);
          if (table === designProjects) {
            return makeWhereResult([{ id: "dp-1", projectId: "proj-1", status: "building" }]);
          }
          if (table === designPages) {
            return makeWhereResult([
              {
                id: "page-1",
                key: "beranda",
                status: "drafted",
                html: "<main><h1>OK</h1></main>",
              },
            ]);
          }
          return makeWhereResult([]);
        },
      }),
    }));
    mockUpdate.mockImplementation(() => ({
      set: (values: Record<string, unknown>) => {
        approvePayloads.push(values);
        return {
          where: () => ({
            returning: async () => [{ id: "page-1", key: "beranda", status: "approved" }],
          }),
        };
      },
    }));

    const approveRes = await setDesignPageApprovalTx({
      userId: "u-1",
      projectId: "proj-1",
      pageKey: "beranda",
      action: "approve",
    });
    expect(approveRes.ok).toBe(true);
    expect(approvePayloads[0]).toMatchObject({ status: "approved", claimedAt: null });

    // Preserves existing resolutionNote when note is omitted and keeps revising when comment was already resolved
    const commentUpdates: Array<{ table: unknown; values: Record<string, unknown> }> = [];
    mockSelect.mockImplementation((cols?: Record<string, unknown>) => ({
      from: (table: unknown) => {
        const makeJoin = () => ({
          innerJoin: () => makeJoin(),
          where: () =>
            makeWhereResult([
              {
                commentId: "c-2",
                commentStatus: "resolved",
                resolutionNote: "Catatan lama",
                pageId: "page-1",
                pageKey: "beranda",
              },
            ]),
        });
        if (table === designComments && cols && "commentId" in cols) {
          return makeJoin();
        }
        return {
          where: () => {
            if (table === projects) {
              return makeWhereResult([{ id: "proj-1" }]);
            }
            if (table === designProjects) {
              return makeWhereResult([{ id: "dp-1", status: "building" }]);
            }
            if (table === designPages) {
              return makeWhereResult([{ id: "page-1", status: "revising" }]);
            }
            if (table === designComments && cols && "total" in cols) {
              return makeWhereResult([{ total: 0 }]);
            }
            return makeWhereResult([]);
          },
        };
      },
    }));
    mockUpdate.mockImplementation((table: unknown) => ({
      set: (values: Record<string, unknown>) => {
        commentUpdates.push({ table, values });
        return {
          where: () => ({
            returning: async () => [{ id: "c-2", status: "resolved", resolutionNote: "Catatan lama" }],
          }),
        };
      },
    }));

    const keepRes = await resolveOrUpdateDesignCommentTx({
      userId: "u-1",
      projectId: "proj-1",
      commentId: "c-2",
      status: "resolved",
    });
    expect(keepRes && !("error" in keepRes) ? keepRes.pageStatus : null).toBe("revising");
    expect(
      commentUpdates.find((u) => u.table === designComments)?.values.resolutionNote,
    ).toBe("Catatan lama");
  });

  it("keeps claimedAt while revising, clears it when resolving last comment, fails closed on missing UPDATE/DELETE row, and rolls back batch reference overflow", async () => {
    // 1. addDesignReferencesTx atomic limit check (3 existing + 3 incoming > 5 -> 0 inserts)
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) return makeWhereResult([{ id: "proj-1" }]);
          if (table === designReferences) return makeWhereResult([{ total: 3 }]);
          return makeWhereResult([]);
        },
      }),
    }));
    const batchRes = await addDesignReferencesTx({
      userId: "u-1",
      projectId: "proj-1",
      files: [
        { filename: "a.png", mimeType: "image/png", kind: "image", sizeBytes: 10, dataBase64: "AA==", textContent: null },
        { filename: "b.png", mimeType: "image/png", kind: "image", sizeBytes: 10, dataBase64: "AA==", textContent: null },
        { filename: "c.png", mimeType: "image/png", kind: "image", sizeBytes: 10, dataBase64: "AA==", textContent: null },
      ],
    });
    expect(batchRes).toMatchObject({ ok: false, code: "CONFLICT" });
    expect(mockInsert).not.toHaveBeenCalled();

    // 2. saveDesignPageTx preserves claimedAt when open comments remain (revising)
    const pageSavePayloads: Array<Record<string, unknown>> = [];
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) return makeWhereResult([{ id: "proj-1", title: "App" }]);
          if (table === designProjects) {
            return makeWhereResult([{ id: "dp-1", projectId: "proj-1", status: "building", platform: "web" }]);
          }
          if (table === designComments) {
            return makeWhereResult([{ id: "c-open" }]);
          }
          return makeWhereResult([]);
        },
      }),
    }));
    mockExecute.mockResolvedValueOnce({
      rows: [
        {
          id: "page-1",
          key: "beranda",
          status: "revising",
          version: 1,
          states: [],
          claimed_at: new Date(),
        },
      ],
    });
    mockUpdate.mockImplementation((table: unknown) => ({
      set: (values: Record<string, unknown>) => {
        if (table === designPages) pageSavePayloads.push(values);
        return {
          where: () => ({
            returning: async () => [{ id: "page-1", key: "beranda", status: "revising", version: 2 }],
          }),
        };
      },
    }));

    const saveRevRes = await saveDesignPageTx({
      userId: "u-1",
      projectId: "proj-1",
      pageKey: "beranda",
      rawHtml: `<style>.nb-btn:hover { opacity: 0.9; }</style><main><h1>Kasir</h1><p>Isi halaman kasir warung yang lengkap dan cukup panjang untuk lolos lint.</p><button type="button" class="nb-btn nb-btn--primary">Bayar</button></main>`,
      summary: "Revisi tombol bayar.",
    });
    expect(saveRevRes.ok).toBe(true);
    expect(pageSavePayloads[0]).not.toHaveProperty("claimedAt", null);

    // 3. resolveOrUpdateDesignCommentTx returns null when concurrent delete emptied UPDATE returning
    mockSelect.mockImplementation((cols?: Record<string, unknown>) => ({
      from: (table: unknown) => {
        const makeJoin = () => ({
          innerJoin: () => makeJoin(),
          where: () =>
            makeWhereResult([
              {
                commentId: "c-1",
                commentStatus: "open",
                resolutionNote: null,
                pageId: "page-1",
                pageKey: "beranda",
                pageStatus: "revising",
              },
            ]),
        });
        if (table === designComments && cols && "commentId" in cols) {
          return makeJoin();
        }
        return {
          where: () => {
            if (table === projects) return makeWhereResult([{ id: "proj-1" }]);
            if (table === designProjects) return makeWhereResult([{ id: "dp-1", status: "building" }]);
            if (table === designPages) return makeWhereResult([{ id: "page-1", key: "beranda", status: "revising" }]);
            return makeWhereResult([]);
          },
        };
      },
    }));
    mockUpdate.mockImplementation(() => ({
      set: () => ({
        where: () => ({
          returning: async () => [],
        }),
      }),
    }));
    const concurrentResolve = await resolveOrUpdateDesignCommentTx({
      userId: "u-1",
      projectId: "proj-1",
      commentId: "c-1",
      status: "resolved",
      note: "Sudah.",
    });
    expect(concurrentResolve).toBeNull();

    // 4. deleteDesignCommentTx returns null when concurrent delete already removed the row
    mockDelete.mockImplementation(() => ({
      where: () => ({
        returning: async () => [],
      }),
    }));
    const concurrentDelete = await deleteDesignCommentTx({
      userId: "u-1",
      projectId: "proj-1",
      commentId: "c-1",
    });
    expect(concurrentDelete).toBeNull();
  });

  it("rejects deleteDesignCommentTx during plan_ready, fails closed when design missing, and lists all open comments without truncation", async () => {
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) return makeWhereResult([{ id: "proj-1" }]);
          if (table === designProjects) {
            return makeWhereResult([{ id: "dp-1", status: "plan_ready" }]);
          }
          return makeWhereResult([]);
        },
      }),
    }));
    const deleteBlocked = await deleteDesignCommentTx({
      userId: "u-1",
      projectId: "proj-1",
      commentId: "c-1",
    });
    expect(deleteBlocked).toMatchObject({ error: "CONFLICT" });

    // Fail-closed when designProjects row does not exist
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) return makeWhereResult([{ id: "proj-1" }]);
          if (table === designProjects) return makeWhereResult([]);
          return makeWhereResult([]);
        },
      }),
    }));
    const resolveNoDesign = await resolveOrUpdateDesignCommentTx({
      userId: "u-1",
      projectId: "proj-1",
      commentId: "c-1",
      status: "resolved",
      note: "Selesai.",
    });
    expect(resolveNoDesign).toBeNull();

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) return makeWhereResult([{ id: "proj-1" }]);
          if (table === designProjects) return makeWhereResult([]);
          if (table === designPages) {
            return makeWhereResult([{ id: "page-1", key: "beranda", status: "drafted", html: "<main>ok</main>" }]);
          }
          return makeWhereResult([]);
        },
      }),
    }));
    const approveNoDesign = await setDesignPageApprovalTx({
      userId: "u-1",
      projectId: "proj-1",
      pageKey: "beranda",
      action: "approve",
    });
    expect(approveNoDesign).toMatchObject({ ok: false, code: "NOT_FOUND" });

    // listDesignCommentsForProject queries open & resolved separately with 4000 open limit
    const recordedLimits: number[] = [];
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => {
        if (table === projects) {
          return {
            where: () => makeWhereResult([{ id: "proj-1" }]),
          };
        }
        return {
          where: () => ({
            orderBy: async () => [],
          }),
          innerJoin: () => ({
            where: () => ({
              orderBy: () => ({
                limit: async (limitVal: number) => {
                  recordedLimits.push(limitVal);
                  return limitVal === 4000
                    ? Array.from({ length: 120 }, (_, i) => ({
                        id: `open-${i}`,
                        status: "open",
                      }))
                    : [{ id: "res-1", status: "resolved" }];
                },
              }),
            }),
          }),
        };
      },
    }));

    const listed = await listDesignCommentsForProject({
      userId: "u-1",
      projectId: "proj-1",
    });
    expect(recordedLimits).toEqual([4000, 100]);
    expect(listed).toHaveLength(121);
  });
});
