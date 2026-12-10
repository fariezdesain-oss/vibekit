import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  getDesignProjectSummaryForUserMock,
  saveDesignPlanTxMock,
  addDesignPagesTxMock,
  claimNextDesignWorkTxMock,
  getProjectStructureMock,
  listPrdForProjectMock,
} = vi.hoisted(() => ({
  getDesignProjectSummaryForUserMock: vi.fn(),
  saveDesignPlanTxMock: vi.fn(),
  addDesignPagesTxMock: vi.fn(),
  claimNextDesignWorkTxMock: vi.fn(),
  getProjectStructureMock: vi.fn(),
  listPrdForProjectMock: vi.fn(),
}));

vi.mock("@/db/repositories/design-projects-repo", () => ({
  getDesignProjectSummaryForUser: getDesignProjectSummaryForUserMock,
}));

vi.mock("@/db/repositories/design-foundations-repo", () => ({
  resolveDesignFoundationBySlug: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/db/repositories/design-pages-repo", () => ({
  saveDesignPlanTx: saveDesignPlanTxMock,
  addDesignPagesTx: addDesignPagesTxMock,
  claimNextDesignWorkTx: claimNextDesignWorkTxMock,
}));

vi.mock("@/db/repositories/design-references-repo", () => ({
  listDesignReferencesForProject: vi.fn().mockResolvedValue([]),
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

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";

const ctx = {
  auth: { tokenId: "t-1", userId: "u-1", scopedProjectId: null },
  appBaseUrl: "http://localhost:3000",
  deps: { authenticate: vi.fn(), listProjects: vi.fn() },
};

describe("DesignKit MCP Structure & PRD alignment (4 gap fixes)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getProjectStructureMock.mockResolvedValue({
      features: [
        {
          key: "layar-kasir",
          title: "Layar Kasir",
          description: "Transaksi penjualan harian di konter.",
          phase: 1,
          priority: "high",
          sub_features: [
            {
              key: "pilih-barang",
              title: "Pilih Barang",
              description: "Cari produk dengan SKU atau nama.",
            },
          ],
        },
        {
          key: "laporan-bulanan",
          title: "Laporan Bulanan",
          description: "Analitik omzet per bulan.",
          phase: 2,
          priority: "low",
          sub_features: [],
        },
      ],
    });
    listPrdForProjectMock.mockResolvedValue({
      sections: [
        { section: "overview", content: "Aplikasi kasir ritel." },
        { section: "requirements", content: "Wajib dukung cetak struk & diskon." },
        { section: "core_features", content: "Kasir cepat dan stok real-time." },
        { section: "user_flow", content: "1. Scan produk -> 2. Bayar -> 3. Struk." },
        { section: "architecture", content: "Next.js App Router + PostgreSQL REST." },
        { section: "database_schema", content: "orders(id, invoice_no, status, total_cents)" },
        { section: "tech_stack", content: "Next.js, Drizzle, Tailwind" },
      ],
    });
  });

  it("exposes architecture & database_schema in get_design_context and sync_required on drift", async () => {
    getDesignProjectSummaryForUserMock.mockResolvedValue({
      project: { id: PROJECT_ID, title: "POS Toko", language: "id" },
      prdComplete: true,
      prdCompleteness: { done: ["overview"], missing: [] },
      designSync: {
        needsSync: true,
        structureChangedSinceDesign: false,
        prdChangedSinceDesign: true,
        uncoveredPhase1Features: [
          { key: "kelola-stok", title: "Kelola Stok", phase: 1 },
        ],
        uncoveredLaterPhaseFeatures: [
          { key: "laporan-bulanan", title: "Laporan Bulanan", phase: 2 },
        ],
      },
      design: {
        id: "dp-1",
        projectId: PROJECT_ID,
        platform: "web" as const,
        foundationSlug: null,
        uiStyle: "custom" as const,
        tokensOverride: null,
        userBrief: null,
        designNotes: null,
        status: "building" as const,
        planApprovedAt: new Date(),
      },
      pages: [],
      counts: { planned: 0, drafted: 0, revising: 0, approved: 0 },
    });

    const { getDesignContextTool } = await import(
      "@/mcp/designkit/tools/get-design-context"
    );
    const { getDesignStatusTool } = await import(
      "@/mcp/designkit/tools/get-design-status"
    );

    const contextRes = await getDesignContextTool.execute(
      { project_id: PROJECT_ID },
      ctx,
    );
    const contextStructured = contextRes.structuredContent as {
      data?: {
        prd?: Record<string, string>;
        sync_required?: {
          prd_changed?: boolean;
          uncovered_phase1_features?: Array<{ key: string }>;
        };
      };
      next_steps?: string[];
    };

    expect(contextStructured.data?.prd?.architecture).toContain("Next.js App Router");
    expect(contextStructured.data?.prd?.database_schema).toContain("invoice_no");
    expect(contextStructured.data?.sync_required).toMatchObject({
      prd_changed: true,
      uncovered_phase1_features: [{ key: "kelola-stok" }],
    });
    expect(contextStructured.next_steps?.[0]).toContain("Peringatan sinkronisasi hulu");

    const compactRes = await getDesignContextTool.execute(
      { project_id: PROJECT_ID, compact: true },
      ctx,
    );
    const compactStructured = compactRes.structuredContent as {
      data?: Record<string, unknown>;
      next_steps?: string[];
    };
    expect(compactStructured.data).not.toHaveProperty("curated_fonts");
    expect(compactStructured.data).not.toHaveProperty("plugin_catalog");
    expect(compactStructured.data).not.toHaveProperty("color_palette");
    expect(compactStructured.data).not.toHaveProperty("design_md_base");
    expect(JSON.stringify(compactStructured).length).toBeLessThan(
      JSON.stringify(contextStructured).length,
    );

    const statusRes = await getDesignStatusTool.execute(
      { project_id: PROJECT_ID },
      ctx,
    );
    const statusStructured = statusRes.structuredContent as {
      data?: {
        sync_required?: { prd_changed?: boolean };
        uncovered_later_phase_features?: Array<{ key: string }>;
      };
      next_steps?: string[];
    };

    expect(statusStructured.data?.sync_required?.prd_changed).toBe(true);
    expect(statusStructured.data?.uncovered_later_phase_features).toMatchObject([
      { key: "laporan-bulanan" },
    ]);
    expect(statusStructured.next_steps?.join("\n")).toContain("Fase 2-4");
  });

  it("injects linked_features (with sub_features) & relevant_prd into get_next_design_work for both draft and revise", async () => {
    getDesignProjectSummaryForUserMock.mockResolvedValue({
      project: { id: PROJECT_ID, title: "POS Toko", language: "id" },
      prdComplete: true,
      prdCompleteness: { done: ["overview"], missing: [] },
      design: {
        id: "dp-1",
        projectId: PROJECT_ID,
        platform: "web" as const,
        foundationSlug: null,
        uiStyle: "custom" as const,
        tokensOverride: null,
        userBrief: null,
        designNotes: null,
        status: "building" as const,
        planApprovedAt: new Date(),
      },
      pages: [
        {
          id: "p-1",
          key: "kasir",
          title: "Layar Kasir",
          route: "/kasir",
          purpose: "Transaksi",
          featureKeys: ["layar-kasir"],
          sections: ["Keranjang"],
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

    const { getNextDesignWorkTool } = await import(
      "@/mcp/designkit/tools/get-next-design-work"
    );

    claimNextDesignWorkTxMock.mockResolvedValueOnce({
      ok: true,
      work: {
        type: "draft",
        page: {
          id: "p-1",
          key: "kasir",
          title: "Layar Kasir",
          purpose: "Transaksi penjualan",
          route: "/kasir",
          platform: "web",
          featureKeys: ["layar-kasir"],
          sections: ["Keranjang"],
          states: ["empty"],
          notes: null,
          version: 0,
          html: null,
        },
        comments: [],
      },
    });

    const draftRes = await getNextDesignWorkTool.execute(
      { project_id: PROJECT_ID },
      ctx,
    );
    const draftWork = (
      draftRes.structuredContent as {
        data?: {
          work?: {
            linked_features?: Array<{
              key: string;
              sub_features: Array<{ key: string }>;
            }>;
            relevant_prd?: Record<string, string>;
          };
        };
      }
    )?.data?.work;

    expect(draftWork?.linked_features).toHaveLength(1);
    expect(draftWork?.linked_features?.[0]?.key).toBe("layar-kasir");
    expect(draftWork?.linked_features?.[0]?.sub_features[0]?.key).toBe(
      "pilih-barang",
    );
    expect(draftWork?.relevant_prd?.database_schema).toContain("invoice_no");
    expect(draftWork?.relevant_prd?.user_flow).toContain("Scan produk");

    claimNextDesignWorkTxMock.mockResolvedValueOnce({
      ok: true,
      work: {
        type: "revise",
        page: {
          id: "p-1",
          key: "kasir",
          title: "Layar Kasir",
          purpose: "Transaksi penjualan",
          route: "/kasir",
          platform: "web",
          featureKeys: ["layar-kasir"],
          sections: ["Keranjang"],
          states: ["empty"],
          notes: null,
          version: 1,
          html: "<main><h1>Kasir</h1></main>",
        },
        comments: [
          {
            id: "c-1",
            vkId: "frame",
            tag: "screen",
            textSnippet: "Layar Kasir",
            text: "Tambahkan nomor invoice dari skema DB.",
            fromVersion: 1,
          },
        ],
      },
    });

    const reviseRes = await getNextDesignWorkTool.execute(
      { project_id: PROJECT_ID },
      ctx,
    );
    const reviseWork = (
      reviseRes.structuredContent as {
        data?: {
          work?: {
            type?: string;
            linked_features?: Array<{ key: string }>;
            relevant_prd?: Record<string, string>;
          };
        };
      }
    )?.data?.work;

    expect(reviseWork?.type).toBe("revise");
    expect(reviseWork?.linked_features?.[0]?.key).toBe("layar-kasir");
    expect(reviseWork?.relevant_prd?.database_schema).toContain("invoice_no");
  });

  it("surfaces uncovered Phase 2-4 features in save_design_plan", async () => {
    getDesignProjectSummaryForUserMock.mockResolvedValue({
      project: { id: PROJECT_ID, title: "POS Toko", language: "id" },
      prdComplete: true,
      prdCompleteness: { done: ["overview"], missing: [] },
      design: {
        id: "dp-1",
        projectId: PROJECT_ID,
        platform: "web" as const,
        foundationSlug: null,
        uiStyle: "custom" as const,
        tokensOverride: null,
        userBrief: null,
        designNotes: null,
        status: "planning" as const,
        planApprovedAt: null,
      },
      pages: [],
      counts: { planned: 0, drafted: 0, revising: 0, approved: 0 },
    });

    saveDesignPlanTxMock.mockResolvedValue({
      ok: true,
      pages: [{ key: "kasir" }],
      status: "plan_ready",
      customPaletteSaved: false,
      typographySaved: false,
      sharedCssSaved: false,
      uncoveredLaterPhaseFeatures: [
        { key: "laporan-bulanan", title: "Laporan Bulanan", phase: 2 },
      ],
    });

    const { saveDesignPlanTool } = await import(
      "@/mcp/designkit/tools/save-design-plan"
    );
    const saveRes = await saveDesignPlanTool.execute(
      {
        project_id: PROJECT_ID,
        pages: [
          {
            key: "kasir",
            title: "Layar Kasir",
            purpose: "Transaksi harian.",
            route: "/kasir",
            feature_keys: ["layar-kasir"],
            sections: ["Keranjang"],
            states: ["empty"],
          },
        ],
      },
      ctx,
    );

    const structured = saveRes.structuredContent as {
      data?: { uncovered_later_phase_features?: Array<{ key: string }> };
      next_steps?: string[];
    };
    expect(structured.data?.uncovered_later_phase_features).toEqual([
      { key: "laporan-bulanan", title: "Laporan Bulanan", phase: 2 },
    ]);
    expect(structured.next_steps?.[0]).toContain("laporan-bulanan (Fase 2)");
  });
});
