import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";

const {
  getDesignProjectSummaryForUserMock,
  saveDesignPlanTxMock,
  claimNextDesignWorkTxMock,
  listDesignReferencesForProjectMock,
  getProjectStructureMock,
  listPrdForProjectMock,
} = vi.hoisted(() => ({
  getDesignProjectSummaryForUserMock: vi.fn(),
  saveDesignPlanTxMock: vi.fn(),
  claimNextDesignWorkTxMock: vi.fn(),
  listDesignReferencesForProjectMock: vi.fn(),
  getProjectStructureMock: vi.fn(),
  listPrdForProjectMock: vi.fn(),
}));

vi.mock("@/db/repositories/design-foundations-repo", () => ({
  resolveDesignFoundationBySlug: vi.fn(async (slug: string) =>
    DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === slug) ?? null,
  ),
}));

vi.mock("@/db/repositories/design-projects-repo", () => ({
  getDesignProjectSummaryForUser: getDesignProjectSummaryForUserMock,
}));

vi.mock("@/db/repositories/design-pages-repo", () => ({
  saveDesignPlanTx: saveDesignPlanTxMock,
  claimNextDesignWorkTx: claimNextDesignWorkTxMock,
}));

vi.mock("@/db/repositories/design-references-repo", () => ({
  listDesignReferencesForProject: listDesignReferencesForProjectMock,
}));

vi.mock("@/db/repositories/project-attachments-repo", () => ({
  listProjectAttachmentsForProject: vi.fn().mockResolvedValue([]),
  listProjectAttachmentMetaForProject: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/db/repositories/design-media-repo", () => ({
  listDesignMediaAssetsForProject: vi.fn().mockResolvedValue([]),
  listDesignMediaAssetMetaForProject: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/db/repositories/features-repo", () => ({
  getProjectStructure: getProjectStructureMock,
}));

vi.mock("@/db/repositories/prd-repo", () => ({
  listPrdForProject: listPrdForProjectMock,
}));

describe("DesignKit MCP tools in Custom Mode", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listDesignReferencesForProjectMock.mockResolvedValue([
      {
        id: "ref-1",
        filename: "palet-warna.png",
        mimeType: "image/png",
        kind: "image",
        sizeBytes: 1024,
        dataBase64: "iVBORw0KGgo=",
        textContent: null,
        createdAt: "2026-11-27T00:00:00.000Z",
      },
    ]);
    getProjectStructureMock.mockResolvedValue({ features: [] });
    listPrdForProjectMock.mockResolvedValue({ sections: [] });
  });

  it(
    "exposes custom mode context + reference-driven contract in get_design_status, get_design_context, get_next_design_work, and forwards custom_palette in save_design_plan",
    async () => {
    const projectId = "11111111-1111-4111-8111-111111111111";
    const ctx = {
      auth: { tokenId: "t-1", userId: "u-1", scopedProjectId: null },
      appBaseUrl: "http://localhost:3000",
      deps: { authenticate: vi.fn(), listProjects: vi.fn() },
    };

    const customSummary = {
      project: { id: projectId, title: "App Kustom", language: "id" },
      prdComplete: true,
      prdCompleteness: { done: ["overview"], missing: [] },
      design: {
        id: "dp-1",
        projectId,
        platform: "web" as const,
        foundationSlug: null,
        uiStyle: "custom" as const,
        tokensOverride: {
          customPalette: {
            name: "Palet Upload",
            mode: "light" as const,
            bg: "#FBF8F3",
            surface: "#FFFFFF",
            text: "#18181B",
            primary: "#C2410C",
          },
        },
        userBrief: "Ikuti template dan palet upload",
        designNotes: null,
        status: "planning" as const,
        planApprovedAt: null,
      },
      pages: [
        {
          id: "p-1",
          key: "beranda",
          title: "Beranda",
          route: "/",
          purpose: "Halaman utama",
          featureKeys: ["beranda"],
          sections: ["Hero", "Daftar"],
          states: ["empty" as const],
          notes: null,
          status: "planned" as const,
          version: 0,
          html: null,
          openComments: 0,
        },
      ],
      counts: { planned: 1, drafted: 0, revising: 0, approved: 0 },
    };

    getDesignProjectSummaryForUserMock.mockResolvedValue(customSummary);

    const { getDesignStatusTool } = await import(
      "@/mcp/designkit/tools/get-design-status"
    );
    const { getDesignContextTool } = await import(
      "@/mcp/designkit/tools/get-design-context"
    );
    const { saveDesignPlanTool } = await import(
      "@/mcp/designkit/tools/save-design-plan"
    );
    const { getNextDesignWorkTool } = await import(
      "@/mcp/designkit/tools/get-next-design-work"
    );

    const statusRes = await getDesignStatusTool.execute(
      { project_id: projectId },
      ctx,
    );
    const statusData = (
      statusRes.structuredContent as {
        data?: { ui_style?: { slug?: string; number?: number }; custom_palette?: unknown };
      }
    )?.data;
    expect(statusData?.ui_style?.slug).toBe("custom");
    expect(statusData?.ui_style?.number).toBe(0);
    expect(statusData?.custom_palette).toBeTruthy();

    const contextRes = await getDesignContextTool.execute(
      { project_id: projectId },
      ctx,
    );
    const contextData = (
      contextRes.structuredContent as {
        data?: {
          ui_style?: {
            slug?: string;
            kit?: unknown;
            motion_stack?: { tier?: string; packages?: string[] };
          };
          html_contract?: string;
          custom_palette?: { primary?: string };
        };
      }
    )?.data;
    expect(contextData?.ui_style?.slug).toBe("custom");
    expect(contextData?.ui_style?.kit).toBeNull();
    expect(contextData?.ui_style?.motion_stack?.tier).toBe("custom-modern");
    expect(contextData?.ui_style?.motion_stack?.packages).toEqual([
      "gsap",
      "motion",
      "lenis",
    ]);
    expect(contextData?.custom_palette?.primary).toBe("#C2410C");
    expect(contextData?.html_contract).toContain("GAYA BEBAS");

    saveDesignPlanTxMock.mockResolvedValue({
      ok: true,
      pages: [{ key: "beranda" }, { key: "kasir" }, { key: "laporan" }],
      status: "plan_ready",
      customPaletteSaved: true,
    });
    const planRes = await saveDesignPlanTool.execute(
      {
        project_id: projectId,
        custom_palette: customSummary.design.tokensOverride.customPalette,
        pages: [
          {
            key: "beranda",
            title: "Beranda",
            purpose: "Halaman utama ringkasan toko.",
            route: "/",
            feature_keys: ["beranda"],
            sections: ["Hero", "Daftar"],
            states: ["empty"],
          },
          {
            key: "kasir",
            title: "Kasir",
            purpose: "Catat transaksi kasir harian.",
            route: "/kasir",
            feature_keys: ["kasir"],
            sections: ["Produk", "Keranjang"],
            states: ["empty"],
          },
          {
            key: "laporan",
            title: "Laporan",
            purpose: "Lihat laporan harian toko.",
            route: "/laporan",
            feature_keys: ["laporan"],
            sections: ["Ringkasan", "Tabel"],
            states: ["empty"],
          },
        ],
      },
      ctx,
    );
    expect(saveDesignPlanTxMock).toHaveBeenCalledWith(
      expect.objectContaining({
        customPalette: customSummary.design.tokensOverride.customPalette,
      }),
    );
    const planData = (
      planRes.structuredContent as { data?: { custom_palette_saved?: boolean } }
    )?.data;
    expect(planData?.custom_palette_saved).toBe(true);

    getDesignProjectSummaryForUserMock.mockResolvedValue({
      ...customSummary,
      design: { ...customSummary.design, status: "building" },
    });
    claimNextDesignWorkTxMock.mockResolvedValue({
      ok: true,
      work: {
        type: "draft",
        page: customSummary.pages[0],
        comments: [],
      },
    });
    const workRes = await getNextDesignWorkTool.execute(
      { project_id: projectId },
      ctx,
    );
    const workData = (
      workRes.structuredContent as {
        data?: {
          work?: {
            design_brief?: {
              ui_style?: {
                slug?: string;
                kit?: unknown;
                motion_stack?: { tier?: string };
              };
              resolved_colors?: { primary?: string };
              background_shell_rule?: string;
            };
          };
        };
      }
    )?.data;
    const workStructured = workRes.structuredContent as {
      next_steps?: string[];
    };
    expect(workData?.work?.design_brief?.ui_style?.slug).toBe("custom");
    expect(workData?.work?.design_brief?.ui_style?.kit).toBeNull();
    expect(workData?.work?.design_brief?.ui_style?.motion_stack?.tier).toBe(
      "custom-modern",
    );
    expect(workData?.work?.design_brief?.resolved_colors?.primary).toBe(
      "#C2410C",
    );
    expect(workData?.work?.design_brief?.background_shell_rule).toContain(
      "Mode Bebas",
    );
    expect(workData?.work?.design_brief?.background_shell_rule).not.toContain(
      "wajib memakai background: transparent",
    );
    expect(workStructured.next_steps?.join("\n")).toContain("user_brief");
    expect(workStructured.next_steps?.join("\n")).not.toContain(
      "ONLY var(--vk-*) tokens",
    );
    expect(workStructured.next_steps?.join("\n")).not.toContain(
      "Foundation + UI Style",
    );
  }, 15_000);

  it("uses active typography display font and palette-aware guidance when Custom Mode is paired with a catalog color palette", async () => {
    const projectId = "22222222-2222-4222-8222-222222222222";
    const selectedPalette = DEFAULT_DESIGN_FOUNDATIONS[0]!;
    const ctx = {
      auth: { tokenId: "t-2", userId: "u-2", scopedProjectId: null },
      appBaseUrl: "http://localhost:3000",
      deps: { authenticate: vi.fn(), listProjects: vi.fn() },
    };

    getDesignProjectSummaryForUserMock.mockResolvedValue({
      project: { id: projectId, title: "App Bebas Palet", language: "id" },
      prdComplete: true,
      prdCompleteness: { done: ["overview"], missing: [] },
      design: {
        id: "dp-2",
        projectId,
        platform: "web" as const,
        foundationSlug: selectedPalette.slug,
        uiStyle: "custom" as const,
        tokensOverride: null,
        userBrief: "Gunakan layout dashboard modern",
        designNotes: null,
        status: "planning" as const,
        planApprovedAt: null,
      },
      pages: [
        {
          id: "p-2",
          key: "beranda",
          title: "Beranda",
          route: "/",
          purpose: "Halaman utama",
          featureKeys: ["beranda"],
          sections: ["Hero", "Daftar"],
          states: ["empty" as const],
          notes: null,
          status: "planned" as const,
          version: 0,
          html: null,
          openComments: 0,
        },
      ],
      counts: { planned: 1, drafted: 0, revising: 0, approved: 0 },
    });

    const { getDesignContextTool } = await import(
      "@/mcp/designkit/tools/get-design-context"
    );

    const contextRes = await getDesignContextTool.execute(
      { project_id: projectId },
      ctx,
    );
    const contextData = (
      contextRes.structuredContent as {
        data?: {
          ui_style?: { slug?: string; kit?: unknown };
          color_palette?: {
            slug?: string;
            name?: string;
            font_display_name?: string;
          } | null;
          foundation?: {
            font_display_name?: string;
            css_variables?: string;
          };
          references_guidance?: string;
          fusion_guide?: { summary?: string };
        };
      }
    )?.data;

    expect(contextData?.ui_style?.slug).toBe("custom");
    expect(contextData?.ui_style?.kit).toBeNull();
    expect(contextData?.color_palette?.slug).toBe(selectedPalette.slug);
    expect(contextData?.color_palette?.name).toBe(selectedPalette.name);
    expect(contextData?.color_palette?.font_display_name).toBe(
      "Plus Jakarta Sans",
    );
    expect(contextData?.color_palette?.font_display_name).toBe(
      contextData?.foundation?.font_display_name,
    );
    expect(contextData?.color_palette?.font_display_name).not.toBe(
      "Archivo Black",
    );
    expect(contextData?.foundation?.css_variables).toContain(
      `--vk-color-primary: ${selectedPalette.tokens.color.primary};`,
    );
    expect(contextData?.references_guidance).toContain(selectedPalette.name);
    expect(contextData?.references_guidance).toContain(
      "tidak perlu mengisi save_design_plan.custom_palette",
    );
    expect(contextData?.references_guidance).not.toContain(
      "Ekstrak hex warna dari gambar palet",
    );
    expect(contextData?.fusion_guide?.summary).toContain(selectedPalette.name);
    expect(contextData?.fusion_guide?.summary).toContain(
      "jangan menimpa palet terpilih dengan custom_palette",
    );
    expect(contextData?.fusion_guide?.summary).not.toContain(
      "simpan hex palet lewat save_design_plan.custom_palette",
    );
  });
});
