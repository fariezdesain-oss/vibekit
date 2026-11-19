import { beforeEach, describe, expect, it, vi } from "vitest";
import { designComments, designPages, designProjects, projects, tasks } from "@/db/schema";

const { mockSelect, mockExecute, mockInsert, mockUpdate } = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockExecute: vi.fn(),
  mockInsert: vi.fn(),
  mockUpdate: vi.fn(),
}));

vi.mock("@/db/client", () => ({
  getDb: vi.fn(),
  withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      select: mockSelect,
      execute: mockExecute,
      insert: mockInsert,
      update: mockUpdate,
      delete: vi.fn(),
    }),
}));

import {
  saveDesignPageTx,
  setDesignPageApprovalTx,
} from "@/db/repositories/design-pages-repo";
import { completeTaskTx } from "@/db/repositories/tasks-repo";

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
                { id: "dp-1", projectId: "proj-1", platform: "web" },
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

  it("resets designStale to false when completeTaskTx marks a task done", async () => {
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
            return Promise.resolve([{ status: "done" }]);
          }
          return Promise.resolve([]);
        },
      }),
    }));

    mockUpdate.mockImplementation(() => ({
      set: (payload: Record<string, unknown>) => {
        setPayloads.push(payload);
        return {
          where: (/* ... */) => ({
            returning: async () => [
              { id: "t-1", key: "T-001", status: "done", designStale: false },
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
      summary: "Menyelaraskan tampilan dengan DesignKit v2.",
      filesChanged: ["src/app/kasir/page.tsx"],
    });

    expect(res.ok).toBe(true);
    expect(setPayloads[0]).toMatchObject({
      status: "done",
      designStale: false,
    });
  });
});
