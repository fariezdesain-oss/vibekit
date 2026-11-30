import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  designFoundations,
  designPages,
  designProjects,
  designReferences,
  features,
  prdSections,
  projectAttachments,
  projects,
  tasks,
} from "@/db/schema";

const {
  mockTxSelect,
  mockTxExecute,
  mockTxUpdate,
  mockTxInsert,
  mockGetProjectForUser,
  mockGetDesignProjectSummaryForUser,
  mockResolveDesignFoundationBySlug,
  mockGetProjectStructure,
  mockListDesignReferencesForProject,
} = vi.hoisted(() => ({
  mockTxSelect: vi.fn(),
  mockTxExecute: vi.fn(),
  mockTxUpdate: vi.fn(),
  mockTxInsert: vi.fn(),
  mockGetProjectForUser: vi.fn(),
  mockGetDesignProjectSummaryForUser: vi.fn(),
  mockResolveDesignFoundationBySlug: vi.fn(),
  mockGetProjectStructure: vi.fn(),
  mockListDesignReferencesForProject: vi.fn(),
}));

vi.mock("@/db/client", () => ({
  getDb: vi.fn(),
  withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      select: mockTxSelect,
      execute: mockTxExecute,
      update: mockTxUpdate,
      insert: mockTxInsert,
    }),
}));

vi.mock("@/db/repositories/projects-repo", () => ({
  getProjectForUser: mockGetProjectForUser,
}));

vi.mock("@/db/repositories/design-projects-repo", () => ({
  getDesignProjectSummaryForUser: mockGetDesignProjectSummaryForUser,
}));

vi.mock("@/db/repositories/design-foundations-repo", () => ({
  resolveDesignFoundationBySlug: mockResolveDesignFoundationBySlug,
}));

vi.mock("@/db/repositories/features-repo", () => ({
  getProjectStructure: mockGetProjectStructure,
}));

vi.mock("@/db/repositories/design-references-repo", () => ({
  listDesignReferencesForProject: mockListDesignReferencesForProject,
}));

import type { McpToolExecutionContext } from "@/mcp/types";
import { getNextTaskTool } from "@/mcp/tools/get-next-task";
import { getTaskDesignTool } from "@/mcp/tools/get-task-design";

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";

const CTX: McpToolExecutionContext = {
  auth: {
    userId: "u-1",
    tokenId: "tok-1",
    scopes: ["vibekit"],
    scopedProjectId: null,
  },
  appBaseUrl: "http://localhost:3000",
  deps: {
    authenticate: async () => null,
    listProjects: async () => [],
  },
};

function setupClaimMocks(params: {
  designProject: Record<string, unknown> | null;
  designPagesRows?: Array<Record<string, unknown>>;
  claimedTaskRow: Record<string, unknown>;
  isFirstTask?: boolean;
}) {
  const projectRecord = {
    id: PROJECT_ID,
    userId: "u-1",
    title: "Kasir Toko",
    stage: "implementation",
    language: "id",
    platforms: ["web"],
    storageMode: "non_local",
    templateSlug: null,
    executionApprovedAt: new Date(),
  };

  mockGetProjectForUser.mockResolvedValue(projectRecord);

  mockTxSelect.mockImplementation(() => ({
    from: (table: unknown) => ({
      where: () => {
        if (table === projects) {
          return { limit: async () => [projectRecord] };
        }
        if (table === designProjects) {
          return {
            limit: async () =>
              params.designProject ? [params.designProject] : [],
          };
        }
        if (table === designPages) {
          return {
            orderBy: async () => params.designPagesRows ?? [],
          };
        }
        if (table === designFoundations) {
          return { orderBy: async () => [] };
        }
        if (table === tasks) {
          return Promise.resolve([
            {
              totalDone: params.isFirstTask ? 0 : 1,
              totalInProgress: 1,
            },
          ]);
        }
        if (table === features) {
          return Promise.resolve([{ title: "Kasir" }]);
        }
        if (
          table === designReferences ||
          table === prdSections ||
          table === projectAttachments
        ) {
          return Promise.resolve([]);
        }
        return { limit: async () => [] };
      },
    }),
  }));

  mockTxExecute.mockResolvedValue({ rows: [params.claimedTaskRow] });

  mockTxUpdate.mockImplementation(() => ({
    set: () => ({
      where: () => ({
        returning: async () => [
          {
            id: params.claimedTaskRow.id,
            key: params.claimedTaskRow.key,
            title: params.claimedTaskRow.title,
            description: params.claimedTaskRow.description,
            featureKey: params.claimedTaskRow.feature_key,
            subFeatureKey: params.claimedTaskRow.sub_feature_key,
            phase: params.claimedTaskRow.phase,
            priority: params.claimedTaskRow.priority,
            acceptanceCriteria: params.claimedTaskRow.acceptance_criteria,
            dependsOn: params.claimedTaskRow.depends_on,
            attempts: Number(params.claimedTaskRow.attempts ?? 0) + 1,
            status: "in_progress",
          },
        ],
      }),
    }),
  }));

  mockTxInsert.mockImplementation(() => ({
    values: () => ({ returning: async () => [{ id: "ev-1" }] }),
  }));
}

function parseToolText(res: {
  content: Array<{ type: string; text?: string }>;
}): string {
  const first = res.content[0];
  return first && typeof first.text === "string" ? first.text : "";
}

describe("DesignKit -> Task MCP end-to-end handoff", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockResolveDesignFoundationBySlug.mockResolvedValue(null);
    mockGetProjectStructure.mockResolvedValue({ features: [{ title: "Kasir" }] });
    mockListDesignReferencesForProject.mockResolvedValue([]);
  });

  it("keeps projects that skip DesignKit completely free of design context", async () => {
    setupClaimMocks({
      designProject: null,
      claimedTaskRow: {
        id: "t-1",
        key: "T-001",
        title: "Setup proyek dan skema database",
        description: "Buat Next.js dan tabel awal.",
        feature_key: "kasir",
        sub_feature_key: null,
        phase: 1,
        priority: "high",
        acceptance_criteria: ["Migrasi lulus"],
        depends_on: [],
        status: "todo",
        attempts: 0,
        position: 0,
        design_page_key: null,
      },
      isFirstTask: true,
    });

    const nextRes = await getNextTaskTool.execute(
      { project_id: PROJECT_ID },
      CTX,
    );
    const text = parseToolText(nextRes);
    expect(text).toContain("T-001");
    expect(text).not.toContain('"design_foundation"');
    expect(text).not.toContain('"design":');
    expect(text).not.toContain("framer-motion");
    expect(text).not.toContain("lenis");

    mockGetDesignProjectSummaryForUser.mockResolvedValue(null);
    const designRes = await getTaskDesignTool.execute(
      { project_id: PROJECT_ID },
      CTX,
    );
    expect(designRes.isError).toBe(true);
    expect(parseToolText(designRes)).toContain("NOT_FOUND");
  });

  it("injects design_foundation with gsap + motion + lenis on Neo-Brutalism setup/theme task", async () => {
    setupClaimMocks({
      designProject: {
        id: "dp-1",
        projectId: PROJECT_ID,
        platform: "web",
        foundationSlug: null,
        uiStyle: "neo-brutalism",
        tokensOverride: {
          backgroundPattern: "dots",
          backgroundPatternTone: "colored",
          sharedCss: ".app-shell { border: 3px solid #161616; }",
        },
        userBrief: null,
        designNotes: null,
      },
      designPagesRows: [
        {
          id: "p-1",
          key: "kasir",
          title: "Layar Kasir",
          route: "/kasir",
          purpose: "Transaksi kasir cepat",
          platform: "web",
          sections: ["Header", "Grid Produk", "Keranjang"],
          states: ["empty", "loading"],
          status: "approved",
          version: 1,
          html: "<main><button class='nb-btn'>Bayar</button></main>",
          position: 0,
        },
      ],
      claimedTaskRow: {
        id: "t-1",
        key: "T-001",
        title: "Setup tema global, token, dan motion stack",
        description: "Pasang stylesheet tema dan utilitas gerak aplikasi.",
        feature_key: "kasir",
        sub_feature_key: null,
        phase: 1,
        priority: "high",
        acceptance_criteria: ["Paket motion terpasang"],
        depends_on: [],
        status: "todo",
        attempts: 0,
        position: 0,
        design_page_key: null,
      },
      isFirstTask: true,
    });

    const nextRes = await getNextTaskTool.execute(
      { project_id: PROJECT_ID },
      CTX,
    );
    const text = parseToolText(nextRes);
    expect(text).toContain('"design_foundation"');
    expect(text).toContain('"mode":"style_kit"');
    expect(text).toContain("gsap, motion, lenis");
    expect(text).toContain('data-vk-pattern=\\"dots\\"');
    expect(text).toContain(":where(.vk-btn");
    expect(text).not.toContain('"framer-motion"');
  });

  it("directs Neo-Brutalism UI tasks to gsap + motion + lenis (not framer-motion/shadcn)", async () => {
    setupClaimMocks({
      designProject: {
        id: "dp-1",
        projectId: PROJECT_ID,
        platform: "web",
        foundationSlug: null,
        uiStyle: "neo-brutalism",
        tokensOverride: {
          backgroundPattern: "grid",
          backgroundPatternTone: "neutral",
          sharedCss: ".nb-shell { display: grid; }",
        },
        userBrief: null,
        designNotes: null,
      },
      designPagesRows: [
        {
          id: "p-1",
          key: "kasir",
          title: "Layar Kasir",
          route: "/kasir",
          purpose: "Transaksi kasir",
          platform: "web",
          sections: ["Header", "Keranjang"],
          states: ["empty"],
          status: "approved",
          version: 2,
          html: "<main><div class='nb-card'>Kasir</div></main>",
          position: 0,
        },
      ],
      claimedTaskRow: {
        id: "t-2",
        key: "T-002",
        title: "Bangun UI Layar Kasir",
        description: "Implementasi halaman kasir.",
        feature_key: "kasir",
        sub_feature_key: null,
        phase: 1,
        priority: "high",
        acceptance_criteria: ["Sesuai desain"],
        depends_on: ["T-001"],
        status: "todo",
        attempts: 0,
        position: 1,
        design_page_key: "kasir",
      },
    });

    const nextRes = await getNextTaskTool.execute(
      { project_id: PROJECT_ID },
      CTX,
    );
    const text = parseToolText(nextRes);
    expect(text).toContain("gsap + motion + lenis");
    expect(text).toContain("Style DNA asli 1. Neo Brutalism");
    expect(text).toContain("JANGAN menggantinya menjadi framer-motion");
    expect(text).toContain('"motion_stack"');
    expect(text).toContain('data-vk-pattern=\\"grid\\"');
  });

  it("directs Mode Bebas UI tasks to framer-motion + shadcn/ui Figma-grade contract", async () => {
    setupClaimMocks({
      designProject: {
        id: "dp-1",
        projectId: PROJECT_ID,
        platform: "web",
        foundationSlug: null,
        uiStyle: "custom",
        tokensOverride: null,
        userBrief: "Minimal modern dashboard",
        designNotes: null,
      },
      designPagesRows: [
        {
          id: "p-1",
          key: "kasir",
          title: "Layar Kasir",
          route: "/kasir",
          purpose: "Transaksi kasir",
          platform: "web",
          sections: ["Header", "Keranjang"],
          states: ["empty"],
          status: "approved",
          version: 1,
          html: "<main><h1>Kasir</h1></main>",
          position: 0,
        },
      ],
      claimedTaskRow: {
        id: "t-2",
        key: "T-002",
        title: "Bangun UI Layar Kasir",
        description: "Implementasi halaman kasir.",
        feature_key: "kasir",
        sub_feature_key: null,
        phase: 1,
        priority: "high",
        acceptance_criteria: ["Sesuai desain"],
        depends_on: ["T-001"],
        status: "todo",
        attempts: 0,
        position: 1,
        design_page_key: "kasir",
      },
    });

    const nextRes = await getNextTaskTool.execute(
      { project_id: PROJECT_ID },
      CTX,
    );
    const text = parseToolText(nextRes);
    expect(text).toContain('"mode":"custom_figma_grade"');
    expect(text).toContain("Mode Bebas / Setara Figma");
    expect(text).toContain("'framer-motion'");
    expect(text).toContain("shadcn/ui");
    expect(text).not.toContain("JANGAN menggantinya menjadi framer-motion");
  });

  it("includes sections, states, motion_stack, pattern_css, and references in get_task_design", async () => {
    mockListDesignReferencesForProject.mockResolvedValue([
      {
        id: "ref-1",
        projectId: PROJECT_ID,
        filename: "brand-notes.md",
        mimeType: "text/markdown",
        kind: "text",
        sizeBytes: 32,
        dataBase64: null,
        textContent: "Pakai tombol tebal kuning.",
        createdAt: new Date(),
      },
    ]);
    mockGetDesignProjectSummaryForUser.mockResolvedValue({
      project: { id: PROJECT_ID, title: "Kasir Toko" },
      design: {
        platform: "web",
        foundationSlug: null,
        uiStyle: "neo-brutalism",
        tokensOverride: {
          backgroundPattern: "dots",
          backgroundPatternTone: "colored",
          sharedCss: ".nb-shell { padding: 16px; }",
        },
        userBrief: "Cepat dan tegas",
        designNotes: "Utamakan kontras",
        status: "done",
      },
      pages: [
        {
          key: "kasir",
          title: "Layar Kasir",
          route: "/kasir",
          purpose: "Input belanja",
          platform: "web",
          sections: ["Topbar", "Keranjang", "Modal Bayar"],
          states: ["empty", "error"],
          status: "approved",
          version: 1,
          html: "<main>Kasir</main>",
        },
      ],
    });

    const res = await getTaskDesignTool.execute(
      {
        project_id: PROJECT_ID,
        include: ["design_md", "tokens", "motion", "references"],
      },
      CTX,
    );
    const text = parseToolText(res);
    expect(res.isError).not.toBe(true);
    expect(text).toContain('"sections":');
    expect(text).toContain("Modal Bayar");
    expect(text).toContain('"states":');
    expect(text).toContain('"motion_stack"');
    expect(text).toContain('"pattern_css"');
    expect(text).toContain("brand-notes.md");
    expect(text).toContain("Pakai tombol tebal kuning.");
    expect(text).toContain("gsap + motion + lenis");
    expect(text).toContain("jangan menimpa gaya kit dengan framer-motion");
  });
});
