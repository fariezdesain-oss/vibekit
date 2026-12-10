import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  designCommentAttachments,
  designComments,
  designPages,
  designProjects,
  features,
  projects,
} from "@/db/schema";

const { mockSelect, mockInsert, mockUpdate, mockExecute } = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockInsert: vi.fn(),
  mockUpdate: vi.fn(),
  mockExecute: vi.fn(),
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
      delete: vi.fn(),
      execute: mockExecute,
    }),
}));

const {
  mockGetSummary,
  mockResolveFoundation,
  mockListPrd,
  mockGetStructure,
  mockListReferences,
} = vi.hoisted(() => ({
  mockGetSummary: vi.fn(),
  mockResolveFoundation: vi.fn(),
  mockListPrd: vi.fn(),
  mockGetStructure: vi.fn(),
  mockListReferences: vi.fn(),
}));

vi.mock("@/db/repositories/design-projects-repo", () => ({
  getDesignProjectSummaryForUser: mockGetSummary,
}));
vi.mock("@/db/repositories/design-foundations-repo", () => ({
  resolveDesignFoundationBySlug: mockResolveFoundation,
}));
vi.mock("@/db/repositories/prd-repo", () => ({
  listPrdForProject: mockListPrd,
}));
vi.mock("@/db/repositories/features-repo", () => ({
  getProjectStructure: mockGetStructure,
}));
vi.mock("@/db/repositories/design-references-repo", () => ({
  listDesignReferencesForProject: mockListReferences,
}));

vi.mock("@/db/repositories/project-attachments-repo", () => ({
  listProjectAttachmentsForProject: vi.fn().mockResolvedValue([]),
  listProjectAttachmentMetaForProject: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/db/repositories/design-media-repo", () => ({
  listDesignMediaAssetsForProject: vi.fn().mockResolvedValue([]),
  listDesignMediaAssetMetaForProject: vi.fn().mockResolvedValue([]),
}));

import { createDesignCommentTx } from "@/db/repositories/design-comments-repo";
import {
  addDesignPageTx,
  setDesignPageApprovalTx,
} from "@/db/repositories/design-pages-repo";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { addDesignPageTool } from "@/mcp/designkit/tools/add-design-page";
import { getDesignContextTool } from "@/mcp/designkit/tools/get-design-context";
import { getDesignStatusTool } from "@/mcp/designkit/tools/get-design-status";
import { getNextDesignWorkTool } from "@/mcp/designkit/tools/get-next-design-work";
import type { McpToolExecutionContext } from "@/mcp/types";

describe("DesignKit MCP communication fixes (Option A)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockListReferences.mockResolvedValue([]);
  });

  it("auto-reopens done projects to building and clears claimedAt when user adds a comment", async () => {
    const updatePayloads: Array<{ table: unknown; values: Record<string, unknown> }> = [];
    const insertedEvents: Array<Record<string, unknown>> = [];

    mockSelect.mockImplementation((cols?: Record<string, unknown>) => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return { limit: async () => [{ id: "proj-1" }] };
          }
          if (table === designProjects) {
            return {
              limit: async () => [
                { id: "dp-1", projectId: "proj-1", status: "done" },
              ],
            };
          }
          if (table === designPages) {
            return {
              limit: async () => [
                {
                  id: "page-1",
                  projectId: "proj-1",
                  key: "kasir",
                  version: 2,
                  status: "approved",
                },
              ],
            };
          }
          if (table === designComments && cols && "total" in cols) {
            return Promise.resolve([{ total: 0 }]);
          }
          return Promise.resolve([]);
        },
      }),
    }));

    mockUpdate.mockImplementation((table: unknown) => ({
      set: (values: Record<string, unknown>) => {
        updatePayloads.push({ table, values });
        return {
          where: () => ({
            returning: async () => [],
          }),
        };
      },
    }));

    mockInsert.mockImplementation((table: unknown) => ({
      values: (val: Record<string, unknown>) => {
        if (table === designComments) {
          return {
            returning: async () => [{ id: "comment-1", ...val }],
          };
        }
        insertedEvents.push(val);
        return {
          returning: async () => [{ id: 1, ...val }],
        };
      },
    }));

    const res = await createDesignCommentTx({
      userId: "user-1",
      projectId: "proj-1",
      pageKey: "kasir",
      vkId: "frame",
      tag: "screen",
      textSnippet: "Kasir",
      rect: { x: 0, y: 0, width: 100, height: 100 },
      text: "Buat tombol bayar lebih menonjol.",
    });

    expect(res.ok).toBe(true);
    expect(
      updatePayloads.some(
        (u) => u.table === designProjects && u.values.status === "building",
      ),
    ).toBe(true);
    expect(
      updatePayloads.some(
        (u) =>
          u.table === designPages &&
          u.values.status === "revising" &&
          u.values.claimedAt === null,
      ),
    ).toBe(true);
    expect(
      insertedEvents.some((ev) => ev.type === "design.status_changed"),
    ).toBe(true);
  });

  it("clears claimedAt on setDesignPageApprovalTx(request_revision) so new agent session can re-claim immediately", async () => {
    const pageUpdateValues: Array<Record<string, unknown>> = [];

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
                  html: "<main><h1>Kasir</h1><p>Isi panjang halaman kasir.</p></main>",
                },
              ],
            };
          }
          return { limit: async () => [] };
        },
      }),
    }));

    mockUpdate.mockImplementation(() => ({
      set: (values: Record<string, unknown>) => {
        pageUpdateValues.push(values);
        return {
          where: () => ({
            returning: async () => [
              { id: "page-1", key: "kasir", status: "revising", claimedAt: null },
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

    const res = await setDesignPageApprovalTx({
      userId: "user-1",
      projectId: "proj-1",
      pageKey: "kasir",
      action: "request_revision",
    });

    expect(res.ok).toBe(true);
    expect(pageUpdateValues[0]).toMatchObject({
      status: "revising",
      claimedAt: null,
    });
  });

  it("adds a new planned page during building via addDesignPageTx and addDesignPageTool", async () => {
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return { limit: async () => [{ id: "proj-1" }] };
          }
          if (table === designProjects) {
            return { limit: async () => [{ id: "dp-1", status: "building" }] };
          }
          if (table === designProjects) {
            return {
              limit: async () => [
                {
                  id: "dp-1",
                  projectId: "proj-1",
                  platform: "web",
                  status: "building",
                },
              ],
            };
          }
          if (table === designPages) {
            return Promise.resolve([
              { key: "login", position: 0 },
              { key: "kasir", position: 1 },
            ]);
          }
          if (table === features) {
            return Promise.resolve([
              { key: "autentikasi", parentId: null },
              { key: "kasir", parentId: null },
            ]);
          }
          return Promise.resolve([]);
        },
      }),
    }));

    mockInsert.mockImplementation((table: unknown) => ({
      values: (val: Record<string, unknown> | Array<Record<string, unknown>>) => ({
        returning: async () =>
          table === designPages
            ? (Array.isArray(val) ? val : [val]).map((row, idx) => ({
                id: `page-${idx + 3}`,
                ...row,
              }))
            : [{ id: 10, ...(Array.isArray(val) ? val[0] : val) }],
      }),
    }));

    const added = await addDesignPageTx({
      userId: "user-1",
      projectId: "proj-1",
      source: "mcp",
      page: {
        key: "daftar-admin",
        title: "Daftar Admin",
        purpose: "Mendaftarkan akun admin baru beserta peran akses awal.",
        route: "/register",
        feature_keys: ["autentikasi"],
        sections: ["Header", "Form Daftar"],
        states: ["empty", "error"],
      },
    });

    expect(added.ok).toBe(true);
    if (added.ok) {
      expect(added.page.position).toBe(2);
      expect(added.page.status).toBe("planned");
    }

    mockGetSummary.mockResolvedValue({
      project: { id: "11111111-1111-4111-8111-111111111111", title: "Kasir", language: "id" },
      design: { status: "building", platform: "web" },
      pages: [],
      counts: { planned: 0, drafted: 2, revising: 0, approved: 0 },
    });

    const ctx: McpToolExecutionContext = {
      auth: {
        tokenId: "tok-1",
        userId: "user-1",
        scopedProjectId: null,
        scopes: ["designkit"],
      },
      appBaseUrl: "http://localhost:3000",
      deps: {
        authenticate: vi.fn(),
        listProjects: vi.fn(),
      },
    };

    const toolRes = await addDesignPageTool.execute(
      {
        project_id: "11111111-1111-4111-8111-111111111111",
        page: {
          key: "daftar-admin",
          title: "Daftar Admin",
          purpose: "Mendaftarkan akun admin baru beserta peran akses awal.",
          route: "/register",
          feature_keys: ["autentikasi"],
          sections: ["Header", "Form Daftar"],
          states: ["empty"],
        },
      },
      ctx,
    );

    expect(toolRes.isError).not.toBe(true);
    const structured = toolRes.structuredContent as { next_steps?: string[] };
    expect(structured.next_steps?.[0]).toContain("get_next_design_work");
  });

  it("returns status-aware nextSteps from getDesignContextTool (get_next_design_work when building)", async () => {
    const foundation = DEFAULT_DESIGN_FOUNDATIONS[0]!;
    mockResolveFoundation.mockResolvedValue(foundation);
    mockListPrd.mockResolvedValue({ sections: [] });
    mockGetStructure.mockResolvedValue({ features: [] });
    mockGetSummary.mockResolvedValue({
      project: {
        id: "11111111-1111-4111-8111-111111111111",
        title: "Warung",
        language: "id",
      },
      design: {
        status: "building",
        platform: "web",
        foundationSlug: foundation.slug,
        uiStyle: "neo-brutalism",
        tokensOverride: null,
        designNotes: null,
      },
      pages: [],
    });

    const res = await getDesignContextTool.execute(
      { project_id: "11111111-1111-4111-8111-111111111111" },
      {
        auth: {
          tokenId: "tok-1",
          userId: "user-1",
          scopedProjectId: null,
          scopes: ["designkit"],
        },
        appBaseUrl: "http://localhost:3000",
        deps: { authenticate: vi.fn(), listProjects: vi.fn() },
      },
    );

    expect(res.isError).not.toBe(true);
    const structured = res.structuredContent as {
      data?: {
        ui_style?: { slug: string; name: string; button_recipe: string };
        html_contract?: string;
      };
      next_steps?: string[];
    };
    expect(structured.data?.ui_style?.slug).toBe("neo-brutalism");
    expect(structured.data?.ui_style?.button_recipe).toContain("border");
    expect(structured.data?.html_contract).toContain("WAJIB TOMBOL INTERAKTIF");
    expect(structured.next_steps?.join(" ")).toContain("get_next_design_work");
    expect(structured.next_steps?.join(" ")).not.toContain("save_design_plan");
  });

  it("includes user_brief, text references, and multimodal MCP image blocks in getDesignContextTool", async () => {
    const foundation = DEFAULT_DESIGN_FOUNDATIONS[0]!;
    mockResolveFoundation.mockResolvedValue(foundation);
    mockListPrd.mockResolvedValue({ sections: [] });
    mockGetStructure.mockResolvedValue({ features: [] });
    mockListReferences.mockResolvedValue([
      {
        id: "ref-img-1",
        filename: "inspirasi.png",
        mimeType: "image/png",
        kind: "image",
        sizeBytes: 1280,
        dataBase64: "iVBORw0KGgoAAAANSUhEUg==",
        textContent: null,
        createdAt: "2026-11-22T00:00:00.000Z",
      },
      {
        id: "ref-md-1",
        filename: "catatan-ui.md",
        mimeType: "text/markdown",
        kind: "text",
        sizeBytes: 42,
        dataBase64: null,
        textContent: "Gunakan kartu ringkas untuk statistik absensi.",
        createdAt: "2026-11-22T00:00:01.000Z",
      },
    ]);
    mockGetSummary.mockResolvedValue({
      project: {
        id: "11111111-1111-4111-8111-111111111111",
        title: "Absensi",
        language: "id",
      },
      design: {
        status: "planning",
        platform: "web",
        foundationSlug: foundation.slug,
        uiStyle: "claymorphism",
        tokensOverride: null,
        userBrief: "Buat sidebar kiri ringkas dengan kontras tinggi.",
        designNotes: null,
      },
      pages: [],
    });

    const res = await getDesignContextTool.execute(
      { project_id: "11111111-1111-4111-8111-111111111111" },
      {
        auth: {
          tokenId: "tok-1",
          userId: "user-1",
          scopedProjectId: null,
          scopes: ["designkit"],
        },
        appBaseUrl: "http://localhost:3000",
        deps: { authenticate: vi.fn(), listProjects: vi.fn() },
      },
    );

    expect(res.isError).not.toBe(true);
    const structured = res.structuredContent as {
      data?: {
        user_brief?: string | null;
        references?: Array<{ filename: string; text_content?: string }>;
      };
    };
    expect(structured.data?.user_brief).toBe(
      "Buat sidebar kiri ringkas dengan kontras tinggi.",
    );
    expect(structured.data?.references).toHaveLength(2);
    expect(structured.data?.references?.[1]?.text_content).toContain(
      "statistik absensi",
    );
    expect(
      res.content.some(
        (block) =>
          block.type === "image" &&
          block.mimeType === "image/png" &&
          block.data === "iVBORw0KGgoAAAANSUhEUg==",
      ),
    ).toBe(true);
  });

  it("includes UI style & foundation summary in getDesignStatusTool and resolved dark-mode brief in getNextDesignWorkTool", async () => {
    const darkPalette = DEFAULT_DESIGN_FOUNDATIONS.find(
      (f) => f.tokens.mode === "dark",
    )!;
    mockResolveFoundation.mockResolvedValue(darkPalette);

    const ctx: McpToolExecutionContext = {
      auth: {
        tokenId: "tok-1",
        userId: "user-1",
        scopedProjectId: null,
        scopes: ["designkit"],
      },
      appBaseUrl: "http://localhost:3000",
      deps: { authenticate: vi.fn(), listProjects: vi.fn() },
    };

    mockGetSummary.mockResolvedValue({
      project: {
        id: "11111111-1111-4111-8111-111111111111",
        title: "Jadwal",
        language: "id",
      },
      prdComplete: true,
      prdCompleteness: { done: ["overview"], missing: [] },
      design: null,
      pages: [],
      counts: { planned: 0, drafted: 0, revising: 0, approved: 0 },
    });

    const notStartedRes = await getDesignStatusTool.execute(
      { project_id: "11111111-1111-4111-8111-111111111111" },
      ctx,
    );
    const notStartedData = notStartedRes.structuredContent as {
      next_steps?: string[];
    };
    expect(notStartedData.next_steps?.join(" ")).toContain("6 gaya UI/UX");

    mockGetSummary.mockResolvedValue({
      project: {
        id: "11111111-1111-4111-8111-111111111111",
        title: "Jadwal",
        language: "id",
      },
      prdComplete: true,
      prdCompleteness: { done: ["overview"], missing: [] },
      design: {
        status: "building",
        platform: "web",
        foundationSlug: darkPalette.slug,
        uiStyle: "glassmorphism",
        tokensOverride: null,
        planApprovedAt: new Date(),
      },
      pages: [],
      counts: { planned: 1, drafted: 0, revising: 0, approved: 0 },
    });

    const activeStatusRes = await getDesignStatusTool.execute(
      { project_id: "11111111-1111-4111-8111-111111111111" },
      ctx,
    );
    const activeStatus = activeStatusRes.structuredContent as {
      summary?: string;
      data?: {
        foundation_name?: string;
        ui_style?: { number: number; slug: string; name: string };
      };
    };
    expect(activeStatus.summary).toContain(darkPalette.name);
    expect(activeStatus.summary).toContain("3. Glassmorphism");
    expect(activeStatus.data?.foundation_name).toBe(darkPalette.name);
    expect(activeStatus.data?.ui_style?.slug).toBe("glassmorphism");

    mockSelect.mockImplementation(() => ({
      from: () => ({
        where: () => ({
          limit: async () => [
            { id: "11111111-1111-4111-8111-111111111111", status: "building" },
          ],
        }),
      }),
    }));
    mockExecute.mockResolvedValue({
      rows: [{ id: "page-1", work_type: "draft" }],
    });
    mockUpdate.mockImplementation(() => ({
      set: () => ({
        where: () => ({
          returning: async () => [
            {
              id: "page-1",
              key: "beranda",
              title: "Beranda",
              purpose: "Halaman utama penjadwalan pertemuan.",
              route: "/",
              featureKeys: ["jadwal"],
              sections: ["Hero", "Slot"],
              states: [],
              notes: null,
            },
          ],
        }),
      }),
    }));

    const workRes = await getNextDesignWorkTool.execute(
      { project_id: "11111111-1111-4111-8111-111111111111" },
      ctx,
    );
    const workData = workRes.structuredContent as {
      data?: {
        work?: {
          design_brief?: {
            foundation?: { mode: string };
            resolved_colors?: { primary: string; surface: string };
          };
        };
      };
    };
    expect(workData.data?.work?.design_brief?.foundation?.mode).toBe("dark");
    expect(workData.data?.work?.design_brief?.resolved_colors?.primary).toBe(
      darkPalette.tokens.color.primary,
    );
  });

  it("getNextDesignWorkTool rejects missing foundationSlug before claiming work and attaches image blocks when references exist", async () => {
    const ctx: McpToolExecutionContext = {
      auth: {
        tokenId: "tok-1",
        userId: "user-1",
        scopedProjectId: null,
        scopes: ["designkit"],
      },
      appBaseUrl: "http://localhost:3000",
      deps: { authenticate: vi.fn(), listProjects: vi.fn() },
    };

    mockResolveFoundation.mockResolvedValueOnce(null);
    mockGetSummary.mockResolvedValueOnce({
      project: { id: "11111111-1111-4111-8111-111111111111", title: "Kasir", language: "id" },
      design: {
        status: "building",
        platform: "web",
        foundationSlug: "tidak-ada",
        uiStyle: "neo-brutalism",
        tokensOverride: null,
      },
      pages: [],
    });

    const missingFoundationRes = await getNextDesignWorkTool.execute(
      { project_id: "11111111-1111-4111-8111-111111111111" },
      ctx,
    );
    expect(missingFoundationRes.isError).toBe(true);
    expect(mockExecute).not.toHaveBeenCalled();

    const ramp = DEFAULT_DESIGN_FOUNDATIONS[0]!;
    mockResolveFoundation.mockResolvedValueOnce(ramp);
    mockGetStructure.mockResolvedValue({ features: [] });
    mockListReferences.mockResolvedValueOnce([
      {
        id: "ref-img-1",
        filename: "referensi-kasir.png",
        mimeType: "image/png",
        kind: "image",
        sizeBytes: 1024,
        dataBase64: "iVBORw0KGgoAAAANSUhEUg==",
        textContent: null,
        createdAt: "2026-11-22T00:00:00.000Z",
      },
      {
        id: "ref-txt-1",
        filename: "catatan-kasir.md",
        mimeType: "text/markdown",
        kind: "text",
        sizeBytes: 34,
        dataBase64: null,
        textContent: "# Aturan\nTombol bayar wajib di atas.",
        createdAt: "2026-11-22T00:00:01.000Z",
      },
    ]);
    mockGetSummary.mockResolvedValueOnce({
      project: { id: "11111111-1111-4111-8111-111111111111", title: "Kasir", language: "id" },
      design: {
        status: "building",
        platform: "web",
        foundationSlug: ramp.slug,
        uiStyle: "neo-brutalism",
        tokensOverride: null,
      },
      pages: [],
    });
    mockSelect.mockImplementation(() => ({
      from: () => ({
        where: () => ({
          limit: async () => [{ id: "11111111-1111-4111-8111-111111111111", status: "building" }],
        }),
      }),
    }));
    mockExecute.mockResolvedValueOnce({ rows: [{ id: "page-1", work_type: "draft" }] });
    mockUpdate.mockImplementation(() => ({
      set: () => ({
        where: () => ({
          returning: async () => [
            {
              id: "page-1",
              key: "beranda",
              title: "Beranda",
              purpose: "Halaman utama",
              route: "/",
              featureKeys: ["kasir"],
              sections: ["Hero", "Tabel"],
              states: [],
              notes: null,
            },
          ],
        }),
      }),
    }));

    const workWithImages = await getNextDesignWorkTool.execute(
      { project_id: "11111111-1111-4111-8111-111111111111" },
      ctx,
    );
    expect(workWithImages.isError).not.toBe(true);
    expect(
      workWithImages.content.some(
        (b) => b.type === "image" && b.mimeType === "image/png" && b.data === "iVBORw0KGgoAAAANSUhEUg==",
      ),
    ).toBe(true);
    const workBriefRefs = (
      workWithImages.structuredContent as {
        data?: {
          work?: {
            design_brief?: {
              references?: Array<{ filename: string; text_content?: string }>;
            };
          };
        };
      }
    ).data?.work?.design_brief?.references;
    expect(workBriefRefs?.find((r) => r.filename === "catatan-kasir.md")?.text_content).toBe(
      "# Aturan\nTombol bayar wajib di atas.",
    );
  });

  it("exposes has_sandbox_code and sandbox_code in get_next_design_work revise payload", async () => {
    const sampleTsx =
      'import React from "react";\nexport default function Studio(){ return <main><h1>Studio</h1></main>; }';
    const ctx: McpToolExecutionContext = {
      auth: { tokenId: "t1", userId: "user-1", scopedProjectId: null },
      appBaseUrl: "http://localhost:3000",
      deps: { authenticate: vi.fn(), listProjects: vi.fn() },
    };

    mockResolveFoundation.mockResolvedValueOnce(null);
    mockGetStructure.mockResolvedValueOnce({ features: [] });
    mockListPrd.mockResolvedValueOnce({ sections: [] });
    mockGetSummary.mockResolvedValueOnce({
      project: { id: "11111111-1111-4111-8111-111111111111", title: "Studio 3D", language: "id" },
      design: {
        status: "building",
        platform: "web",
        foundationSlug: null,
        uiStyle: "custom",
        tokensOverride: { sandboxMode: "open_sandbox" },
      },
      pages: [
        {
          id: "page-1",
          key: "studio",
          title: "Studio",
          route: "/studio",
          platform: "web",
          status: "revising",
          hasSandboxCode: true,
        },
      ],
    });
    mockSelect.mockImplementation((cols?: Record<string, unknown>) => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return { limit: async () => [{ id: "11111111-1111-4111-8111-111111111111", title: "Studio 3D", language: "id" }] };
          }
          if (table === designProjects) {
            return { limit: async () => [{ id: "dp-1", status: "building" }] };
          }
          if (table === designCommentAttachments) {
            return {
              orderBy: async () => [],
            };
          }
          if (table === designComments && cols && "batchId" in cols) {
            return Promise.resolve([]);
          }
          if (table === designComments) {
            return {
              orderBy: async () => [
                {
                  id: "c-1",
                  pageId: "page-1",
                  batchId: null,
                  vkId: "sb1",
                  tag: "button",
                  textSnippet: "Klik",
                  text: "Ubah warna tombol",
                  fromVersion: 1,
                },
              ],
            };
          }
          return Promise.resolve([]);
        },
      }),
    }));
    mockExecute.mockResolvedValueOnce({ rows: [{ id: "page-1", work_type: "revise" }] });
    mockUpdate.mockImplementation(() => ({
      set: () => ({
        where: () => ({
          returning: async () => [
            {
              id: "page-1",
              key: "studio",
              title: "Studio",
              purpose: "Halaman utama",
              route: "/studio",
              featureKeys: [],
              sections: ["Hero"],
              states: [],
              notes: null,
              version: 1,
              html: "<main><h1>Studio</h1></main>",
              sandboxCode: sampleTsx,
            },
          ],
        }),
      }),
    }));
    mockInsert.mockImplementation(() => ({
      values: () => ({ returning: async () => [{ id: "ev-1" }] }),
    }));

    const res = await getNextDesignWorkTool.execute(
      { project_id: "11111111-1111-4111-8111-111111111111" },
      ctx,
    );
    expect(res.isError).not.toBe(true);
    const pagePayload = (
      res.structuredContent as {
        data?: {
          work?: {
            type?: string;
            page?: { has_sandbox_code?: boolean; sandbox_code?: string };
          };
        };
      }
    )?.data?.work;
    expect(pagePayload?.type).toBe("revise");
    expect(pagePayload?.page?.has_sandbox_code).toBe(true);
    expect(pagePayload?.page?.sandbox_code).toBe(sampleTsx);
  });
});
