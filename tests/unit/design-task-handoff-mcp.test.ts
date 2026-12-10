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
  mockGetDesignPageWithVersions,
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
  mockGetDesignPageWithVersions: vi.fn(),
}));

vi.mock("@/db/client", () => ({
  getDb: vi.fn(() => ({
    select: mockTxSelect,
  })),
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

vi.mock("@/db/repositories/design-pages-repo", () => ({
  getDesignPageWithVersions: mockGetDesignPageWithVersions,
}));

import type { McpToolExecutionContext } from "@/mcp/types";
import { completeTaskTool } from "@/mcp/tools/complete-task";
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
  platforms?: string[];
}) {
  const projectRecord = {
    id: PROJECT_ID,
    userId: "u-1",
    title: "Kasir Toko",
    stage: "implementation",
    language: "id",
    platforms: params.platforms ?? ["web"],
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
    expect(text).toContain("SplitWordsHeading");
    expect(text).toContain("RevealCard");
    expect(text).toContain("vibekit://designkit/craft-guides/motion");
    expect(text).toContain('"motion_stack"');
    expect(text).toContain('data-vk-pattern=\\"grid\\"');
  });

  it("directs Mode Bebas UI tasks to unified gsap + motion + lenis + shadcn/ui + StrictMode primitives contract", async () => {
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
    expect(text).toContain("gsap + motion + lenis");
    expect(text).toContain("SplitWordsHeading");
    expect(text).toContain("RevealCard");
    expect(text).toContain("MotionProvider");
    expect(text).toContain("vibekit://designkit/craft-guides/motion");
    expect(text).toContain("shadcn/ui");
    expect(text).not.toContain('"framer-motion"');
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
    expect(text).toContain("SplitWordsHeading");
    expect(text).toContain("RevealCard");
    expect(text).toContain("vibekit://designkit/craft-guides/motion");
  });

  it("propagates surface_mode, craft_checklist, craft_score, custom_palette, kit_css_resource_uri, and on-demand kit_css across get_next_task and get_task_design", async () => {
    setupClaimMocks({
      designProject: {
        id: "dp-1",
        projectId: PROJECT_ID,
        platform: "web",
        foundationSlug: null,
        uiStyle: "custom",
        tokensOverride: {
          designRead: "Dashboard analitik bernuansa tenang dan presisi.",
          pageSurfaceModes: { kasir: "operate" },
          customPalette: {
            name: "Palet Kustom Kasir",
            mode: "light",
            bg: "#F8FAFC",
            surface: "#FFFFFF",
            text: "#0F172A",
            primary: "#0284C7",
          },
        },
        userBrief: "Fokus kecepatan kasir",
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
          sections: ["Header", "Keranjang"],
          states: ["empty", "loading", "error"],
          status: "approved",
          version: 2,
          html: "<main><h1>Kasir</h1><button type='button'>Bayar</button></main>",
          lint: {
            errors: [],
            warnings: [],
            info: [],
            craftScore: {
              score: 92,
              grade: "A",
              surfaceMode: "operate",
              counts: { p0: 0, p1: 0, p2: 2 },
            },
          },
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
    const nextData = (
      nextRes.structuredContent as {
        data?: {
          context?: {
            design?: {
              design_read?: string | null;
              custom_palette?: { name?: string };
              kit_css_resource_uri?: string | null;
              craft_checklist?: string[];
              guide_resource_uris?: Record<string, string>;
              page?: {
                surface_mode?: string;
                craft_score?: { score?: number; grade?: string } | null;
              };
            };
          };
        };
        next_steps?: string[];
      }
    );
    const designPayload = nextData?.data?.context?.design;
    expect(designPayload?.design_read).toBe(
      "Dashboard analitik bernuansa tenang dan presisi.",
    );
    expect(designPayload?.custom_palette?.name).toBe("Palet Kustom Kasir");
    expect(designPayload?.kit_css_resource_uri).toBeNull();
    expect(designPayload?.page?.surface_mode).toBe("operate");
    expect(designPayload?.page?.craft_score?.grade).toBe("A");
    expect(designPayload?.craft_checklist?.length ?? 0).toBeGreaterThan(0);
    expect(designPayload?.guide_resource_uris?.color).toBe(
      "vibekit://designkit/craft-guides/color",
    );
    expect(nextData.next_steps?.[0]).toContain("complete_task");
    expect(nextData.next_steps?.[0]).toContain("vibekit://designkit/craft-guides/motion");
    expect(nextData.next_steps?.[0]).toContain("SplitWordsHeading");
    expect(nextData.next_steps?.[0]).toContain("RevealCard");
    expect(nextData.next_steps?.[0]).toContain("prefers-reduced-motion");
    expect(completeTaskTool.description).toContain("SplitWordsHeading");
    expect(completeTaskTool.description).toContain("RevealCard");
    expect(completeTaskTool.fixHint).toContain("prefers-reduced-motion");

    mockGetDesignProjectSummaryForUser.mockResolvedValueOnce({
      project: { id: PROJECT_ID, title: "Kasir Toko", language: "id" },
      design: {
        platform: "web",
        foundationSlug: null,
        uiStyle: "neo-brutalism",
        tokensOverride: null,
        userBrief: null,
        designNotes: null,
        status: "done",
      },
      pages: [
        {
          key: "kasir",
          title: "Layar Kasir",
          route: "/kasir",
          purpose: "Transaksi kasir",
          platform: "web",
          sections: ["Topbar"],
          states: ["empty"],
          status: "approved",
          version: 1,
          html: "<main>Kasir</main>",
          lint: null,
        },
      ],
    });
    const kitDesignRes = await getTaskDesignTool.execute(
      {
        project_id: PROJECT_ID,
        page_key: "kasir",
        include: ["kit_css", "motion"],
      },
      CTX,
    );
    const kitData = (
      kitDesignRes.structuredContent as {
        data?: {
          kit_css?: string | null;
          kit_css_resource_uri?: string | null;
          craft_checklist?: string[];
          page?: { surface_mode?: string };
        };
      }
    )?.data;
    expect(kitData?.kit_css_resource_uri).toBe(
      `vibekit://project/${PROJECT_ID}/design/kit-css`,
    );
    expect(kitData?.kit_css).toContain(".nb-card");
    expect(kitData?.craft_checklist?.length ?? 0).toBeGreaterThan(0);
    expect(kitData?.page?.surface_mode).toBe("operate");

    mockGetDesignProjectSummaryForUser.mockResolvedValueOnce({
      project: { id: PROJECT_ID, title: "Kasir Toko", language: "id" },
      design: {
        platform: "web",
        foundationSlug: null,
        uiStyle: "custom",
        tokensOverride: null,
        userBrief: "Minimal modern",
        designNotes: null,
        status: "done",
      },
      pages: [
        {
          key: "kasir",
          title: "Layar Kasir",
          route: "/kasir",
          purpose: "Transaksi kasir",
          platform: "web",
          sections: ["Topbar"],
          states: ["empty"],
          status: "approved",
          version: 1,
          html: "<main>Kasir</main>",
          lint: null,
        },
      ],
    });
    const customKitRes = await getTaskDesignTool.execute(
      {
        project_id: PROJECT_ID,
        page_key: "kasir",
        include: ["kit_css", "motion"],
      },
      CTX,
    );
    const customKitData = (
      customKitRes.structuredContent as {
        data?: {
          kit_css?: string | null;
          kit_css_resource_uri?: string | null;
          motion_stack?: {
            mode?: string;
            packages?: string[];
            profile?: { tier?: string } | null;
            required_primitives?: string[];
            blueprint_resource_uri?: string;
          } | null;
        };
      }
    )?.data;
    expect(customKitData?.kit_css).toBeNull();
    expect(customKitData?.kit_css_resource_uri).toBeNull();
    expect(customKitData?.motion_stack?.mode).toBe("custom_figma_grade");
    expect(customKitData?.motion_stack?.packages).toEqual([
      "gsap",
      "motion",
      "lenis",
      "lucide-react",
    ]);
    expect(customKitData?.motion_stack?.profile?.tier).toBe("custom-modern");
    expect(customKitData?.motion_stack?.required_primitives).toEqual([
      "MotionProvider",
      "SplitWordsHeading",
      "RevealCard",
      "RevealSection",
    ]);
    expect(customKitData?.motion_stack?.blueprint_resource_uri).toBe(
      "vibekit://designkit/craft-guides/motion",
    );
  });

  it("keeps mobile DesignKit foundation and UI next_steps isolated to React Native / Expo without web motion primitives", async () => {
    setupClaimMocks({
      platforms: ["mobile"],
      designProject: {
        id: "dp-mob",
        projectId: PROJECT_ID,
        platform: "mobile",
        foundationSlug: null,
        uiStyle: "custom",
        tokensOverride: null,
        userBrief: "Clean native mobile app",
        designNotes: null,
      },
      designPagesRows: [
        {
          id: "p-mob",
          key: "beranda",
          title: "Beranda Mobile",
          route: "/beranda",
          purpose: "Ringkasan mobile",
          platform: "mobile",
          sections: ["Header", "Kartu"],
          states: ["empty"],
          status: "approved",
          version: 1,
          html: "<main><h1>Beranda</h1></main>",
          position: 0,
        },
      ],
      claimedTaskRow: {
        id: "t-mob",
        key: "T-001",
        title: "Setup tema global mobile",
        description: "Inisialisasi token dan shell native.",
        feature_key: "_foundation",
        sub_feature_key: null,
        phase: 1,
        priority: "high",
        acceptance_criteria: ["Tema terpasang"],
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
    const structured = nextRes.structuredContent as {
      data?: { context?: { rules?: string[] } };
      next_steps?: string[];
    };
    const rulesJoined = (structured.data?.context?.rules ?? []).join("\n");
    const nextStepsJoined = (structured.next_steps ?? []).join("\n");
    expect(rulesJoined).toContain("React Native / Expo");
    expect(rulesJoined).not.toContain("SplitWordsHeading");
    expect(rulesJoined).not.toContain("lenis");
    expect(nextStepsJoined).toContain("React Native / Expo");
    expect(nextStepsJoined).not.toContain("SplitWordsHeading");
    expect(nextStepsJoined).not.toContain("RevealCard");
  });

  it("propagates sandbox_code, has_sandbox_code, sandbox_mode, sandbox_dependencies, and enabled_plugins across get_next_task and get_task_design", async () => {
    const sampleTsx =
      'import React from "react";\nexport default function StudioApp(){ return <main><h1>Studio</h1></main>; }';
    setupClaimMocks({
      designProject: {
        id: "dp-sb",
        projectId: PROJECT_ID,
        platform: "web",
        foundationSlug: null,
        uiStyle: "custom",
        tokensOverride: {
          sandboxMode: "open_sandbox",
          sandboxDependencies: { three: "0.170.0" },
          enabledPlugins: ["carousel"],
        },
        userBrief: "Interactive 3D Studio",
        designNotes: null,
      },
      designPagesRows: [
        {
          id: "p-sb",
          key: "studio",
          title: "3D Studio",
          route: "/studio",
          purpose: "Pratinjau 3D interaktif",
          platform: "web",
          sections: ["Canvas"],
          states: ["empty", "loading"],
          status: "approved",
          version: 1,
          html: "<main><h1>Studio</h1></main>",
          sandboxCode: sampleTsx,
          position: 0,
        },
      ],
      claimedTaskRow: {
        id: "t-sb",
        key: "T-003",
        title: "Bangun UI Studio 3D",
        description: "Implementasi halaman studio interaktif.",
        feature_key: "kasir",
        sub_feature_key: null,
        phase: 1,
        priority: "high",
        acceptance_criteria: ["Canvas tampil"],
        depends_on: [],
        status: "todo",
        attempts: 0,
        position: 0,
        design_page_key: "studio",
      },
    });

    const nextRes = await getNextTaskTool.execute(
      { project_id: PROJECT_ID },
      CTX,
    );
    const nextDesign = (
      nextRes.structuredContent as {
        data?: {
          context?: {
            design?: {
              sandbox_mode?: string;
              sandbox_dependencies?: Record<string, string> | null;
              enabled_plugins?: string[];
              page?: {
                has_sandbox_code?: boolean;
                sandbox_code?: string;
              };
            };
          };
        };
      }
    )?.data?.context?.design;
    expect(nextDesign?.sandbox_mode).toBe("open_sandbox");
    expect(nextDesign?.sandbox_dependencies).toEqual({ three: "0.170.0" });
    expect(nextDesign?.enabled_plugins).toEqual(["carousel"]);
    expect(nextDesign?.page?.has_sandbox_code).toBe(true);
    expect(nextDesign?.page?.sandbox_code).toBe(sampleTsx);

    mockGetDesignProjectSummaryForUser.mockResolvedValueOnce({
      project: { id: PROJECT_ID, title: "Kasir Toko", language: "id" },
      design: {
        platform: "web",
        foundationSlug: null,
        uiStyle: "custom",
        tokensOverride: {
          sandboxMode: "open_sandbox",
          sandboxDependencies: { three: "0.170.0" },
        },
        userBrief: "Interactive 3D Studio",
        designNotes: null,
        status: "done",
      },
      pages: [
        {
          key: "studio",
          title: "3D Studio",
          route: "/studio",
          purpose: "Pratinjau 3D interaktif",
          platform: "web",
          sections: ["Canvas"],
          states: ["empty", "loading"],
          status: "approved",
          version: 1,
          html: "<main><h1>Studio</h1></main>",
          hasSandboxCode: true,
          lint: null,
        },
      ],
    });
    mockGetDesignPageWithVersions.mockResolvedValueOnce({
      sandboxCode: sampleTsx,
    });

    const taskDesignRes = await getTaskDesignTool.execute(
      {
        project_id: PROJECT_ID,
        page_key: "studio",
        include: ["html"],
      },
      CTX,
    );
    const taskDesignData = (
      taskDesignRes.structuredContent as {
        data?: {
          pages?: Array<{ key: string; has_sandbox_code?: boolean }>;
          page?: { has_sandbox_code?: boolean; sandbox_code?: string };
        };
      }
    )?.data;
    expect(taskDesignData?.pages?.[0]?.has_sandbox_code).toBe(true);
    expect(taskDesignData?.page?.has_sandbox_code).toBe(true);
    expect(taskDesignData?.page?.sandbox_code).toBe(sampleTsx);
    expect(mockGetDesignPageWithVersions).toHaveBeenCalledWith(
      "u-1",
      PROJECT_ID,
      "studio",
    );
  });
});
