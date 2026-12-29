import { beforeEach, describe, expect, it, vi } from "vitest";
import { computeProjectSyncState } from "@/core/sync-state";
import {
  designCommentAttachments,
  designComments,
  designPages,
  designProjects,
  projects,
} from "@/db/schema";

const {
  mockSelect,
  mockInsert,
  mockUpdate,
  mockDelete,
  mockExecute,
  mockGetProjectForUser,
  mockReplaceProjectStructureTx,
} = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockInsert: vi.fn(),
  mockUpdate: vi.fn(),
  mockDelete: vi.fn(),
  mockExecute: vi.fn(),
  mockGetProjectForUser: vi.fn(),
  mockReplaceProjectStructureTx: vi.fn(),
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

vi.mock("@/db/repositories/events-repo", () => ({
  recordEventInTx: vi.fn().mockResolvedValue(undefined),
  deleteDesignCommentEventsInTx: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/db/repositories/projects-repo", () => ({
  getProjectForUser: mockGetProjectForUser,
}));

vi.mock("@/db/repositories/features-repo", () => ({
  replaceProjectStructureTx: mockReplaceProjectStructureTx,
}));

import {
  createDesignCommentsBatchTx,
  resolveOrUpdateDesignCommentTx,
} from "@/db/repositories/design-comments-repo";
import { saveStructureTool } from "@/mcp/tools/save-structure";

describe("Wave 6A — Data integrity, transaction safety, and state machine", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("createDesignCommentsBatchTx checks attachment quota BEFORE mutating designProjects or inserting comments", async () => {
    const projectId = "11111111-1111-4111-8111-111111111111";
    const pageId = "22222222-2222-4222-8222-222222222222";

    mockSelect.mockImplementation((cols?: Record<string, unknown>) => {
      const chain: Record<string, unknown> = {
        from: (table: unknown) => {
          let rows: unknown[] = [];
          if (table === projects) {
            rows = [{ id: projectId }];
          } else if (table === designProjects) {
            rows = [{ id: "dp-1", status: "done" }];
          } else if (table === designPages) {
            rows = [
              {
                id: pageId,
                key: "home",
                status: "approved",
                version: 2,
                html: "<main>Hello</main>",
              },
            ];
          } else if (table === designComments) {
            rows = [{ total: 0 }];
          } else if (table === designCommentAttachments && cols && "totalCount" in cols) {
            rows = [{ totalCount: 30, totalBytes: 1024 }];
          }
          const resolved = Promise.resolve(rows);
          const inner: Record<string, unknown> = {
            where: () => inner,
            limit: () => inner,
            for: () => resolved,
            then: resolved.then.bind(resolved),
            catch: resolved.catch.bind(resolved),
            finally: resolved.finally.bind(resolved),
          };
          return inner;
        },
      };
      return chain;
    });

    const result = await createDesignCommentsBatchTx({
      userId: "user-1",
      projectId,
      pageKey: "home",
      targets: [
        {
          vkId: "el-1",
          tag: "button",
          textSnippet: "Beli",
          rect: { x: 0, y: 0, width: 10, height: 10 },
        },
      ],
      text: "Perbesar tombol",
      attachments: [
        {
          filename: "ref.png",
          mimeType: "image/png",
          kind: "image",
          sizeBytes: 512,
          dataBase64: "AAAA",
          textContent: null,
        },
      ],
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("CONFLICT");
    }
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("computeProjectSyncState flags tasksNeedsUpdate when PRD is edited directly after tasks were created", () => {
    const state = computeProjectSyncState({
      stage: "tasks",
      prdDoneCount: 7,
      totalTasks: 5,
      uncoveredFeatures: [],
      events: {
        answersSubmittedId: 10,
        structureSavedId: 20,
        prdUpdatedId: 55,
        tasksCreatedId: 40,
      },
    });

    expect(state.prdNeedsUpdate).toBe(false);
    expect(state.tasksNeedsUpdate).toBe(true);
    expect(state.needsSync).toBe(true);
  });

  it("saveStructureTool maps FORBIDDEN_STAGE from replaceProjectStructureTx to MCP FORBIDDEN_STAGE", async () => {
    const projectId = "11111111-1111-4111-8111-111111111111";
    mockGetProjectForUser.mockResolvedValue({
      id: projectId,
      title: "Demo App",
      language: "id",
      stage: "structure",
      answersSubmittedAt: new Date(),
      structureApprovedAt: null,
    });
    mockReplaceProjectStructureTx.mockResolvedValue({
      ok: false,
      code: "FORBIDDEN_STAGE",
      message: 'Struktur fitur tidak dapat ditimpa lewat MCP saat proyek berada di tahap "tasks".',
    });

    const response = await saveStructureTool.execute(
      {
        project_id: projectId,
        features: [
          {
            key: "kasir",
            title: "Kasir",
            description: "Catat transaksi",
            phase: 1,
            priority: "high",
            constraints: ["Tunai saja"],
            non_goals: ["Tanpa payment gateway"],
            sub_features: [{ key: "input", title: "Input", description: "Tambah item" }],
          },
          {
            key: "stok",
            title: "Stok",
            description: "Kelola stok",
            phase: 1,
            priority: "medium",
            constraints: ["Satu gudang"],
            non_goals: ["Tanpa multi-cabang"],
            sub_features: [{ key: "cek", title: "Cek", description: "Lihat sisa" }],
          },
          {
            key: "laporan",
            title: "Laporan",
            description: "Rekap harian",
            phase: 2,
            priority: "low",
            constraints: ["Format ringkas"],
            non_goals: ["Tanpa ekspor akuntansi"],
            sub_features: [{ key: "harian", title: "Harian", description: "Omzet per hari" }],
          },
        ],
      },
      {
        auth: {
          userId: "user-1",
          tokenId: "tok-1",
          scopedProjectId: null,
          scopes: ["vibekit"],
        },
        appBaseUrl: "http://localhost:3000",
        deps: {} as never,
      },
    );

    expect(response.isError).toBe(true);
    const firstContent = response.content[0];
    const text = firstContent && firstContent.type === "text" ? firstContent.text : "";
    expect(text).toContain("FORBIDDEN_STAGE");
    expect(text).not.toContain("NOT_FOUND");
  });

  it("resolveOrUpdateDesignCommentTx rejects status 'done' when allowedStatuses is ['building']", async () => {
    const projectId = "11111111-1111-4111-8111-111111111111";
    const commentId = "33333333-3333-4333-8333-333333333333";
    const pageId = "22222222-2222-4222-8222-222222222222";

    mockSelect.mockImplementation(() => {
      const chain: Record<string, unknown> = {
        from: (table: unknown) => {
          let rows: unknown[] = [];
          if (table === projects) {
            rows = [{ id: projectId }];
          } else if (table === designProjects) {
            rows = [{ id: "dp-1", status: "done" }];
          } else if (table === designComments) {
            rows = [
              {
                commentId,
                commentStatus: "open",
                resolutionNote: null,
                pageId,
                pageKey: "home",
                pageStatus: "approved",
              },
            ];
          } else if (table === designPages) {
            rows = [{ id: pageId, status: "approved" }];
          }
          const resolved = Promise.resolve(rows);
          const inner: Record<string, unknown> = {
            innerJoin: () => inner,
            where: () => inner,
            limit: () => inner,
            for: () => resolved,
            then: resolved.then.bind(resolved),
            catch: resolved.catch.bind(resolved),
            finally: resolved.finally.bind(resolved),
          };
          return inner;
        },
      };
      return chain;
    });

    const result = await resolveOrUpdateDesignCommentTx({
      userId: "user-1",
      projectId,
      commentId,
      status: "resolved",
      note: "Sudah diperbaiki",
      allowedStatuses: ["building"],
    });

    expect(result).toEqual({
      error: "CONFLICT",
      message: 'Komentar revisi tidak dapat diubah saat status desain "done".',
    });
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});
