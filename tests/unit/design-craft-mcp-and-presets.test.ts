import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  applyCraftRevisionPreset,
  CRAFT_REVISION_PRESETS,
} from "@/design/comment-api";
import { buildRevisionPresetGuidance } from "@/design/craft-contract";
import {
  CRAFT_GUIDE_TOPICS,
  getCraftGuideMarkdown,
} from "@/design/craft-guides";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";

const {
  mockGetSummary,
  mockResolveFoundation,
  mockListPrd,
  mockGetStructure,
  mockListReferences,
  mockListAttachments,
  mockClaimWork,
  mockSaveDesignPageTx,
  mockGetDesignPageWithVersions,
} = vi.hoisted(() => ({
  mockGetSummary: vi.fn(),
  mockResolveFoundation: vi.fn(),
  mockListPrd: vi.fn(),
  mockGetStructure: vi.fn(),
  mockListReferences: vi.fn(),
  mockListAttachments: vi.fn(),
  mockClaimWork: vi.fn(),
  mockSaveDesignPageTx: vi.fn(),
  mockGetDesignPageWithVersions: vi.fn(),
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
  listProjectAttachmentsForProject: mockListAttachments,
  listProjectAttachmentMetaForProject: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/db/repositories/design-media-repo", () => ({
  listDesignMediaAssetsForProject: vi.fn().mockResolvedValue([]),
  listDesignMediaAssetMetaForProject: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/db/repositories/design-pages-repo", () => ({
  claimNextDesignWorkTx: mockClaimWork,
  saveDesignPageTx: mockSaveDesignPageTx,
  getDesignPageWithVersions: mockGetDesignPageWithVersions,
}));

import { createCombinedMcpServer } from "@/mcp/combined-server";
import { readDesignKitResource } from "@/mcp/designkit/resources";
import { getDesignContextTool } from "@/mcp/designkit/tools/get-design-context";
import { getDesignPageTool } from "@/mcp/designkit/tools/get-design-page";
import { getNextDesignWorkTool } from "@/mcp/designkit/tools/get-next-design-work";
import { saveDesignPageTool } from "@/mcp/designkit/tools/save-design-page";
import type { McpToolExecutionContext } from "@/mcp/types";

function makeCtx(): McpToolExecutionContext {
  return {
    auth: {
      userId: "u-craft-1",
      tokenId: "tok-craft",
      scopes: ["vibekit", "designkit"],
      scopedProjectId: null,
    },
    appBaseUrl: "http://localhost:3000",
    deps: {
      authenticate: vi.fn(),
      listProjects: vi.fn().mockResolvedValue([]),
      listDesignProjects: vi.fn().mockResolvedValue([]),
    },
  };
}

describe("DesignKit Craft Guides MCP, Tool Contracts, & Impeccable Revision Presets", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockResolveFoundation.mockResolvedValue(DEFAULT_DESIGN_FOUNDATIONS[0]);
    mockListPrd.mockResolvedValue({ sections: [] });
    mockGetStructure.mockResolvedValue({ features: [] });
    mockListReferences.mockResolvedValue([]);
    mockListAttachments.mockResolvedValue([]);
    mockGetSummary.mockResolvedValue({
      project: {
        id: PROJECT_ID,
        title: "Kasir Toko",
        idea: "Aplikasi kasir warung",
        language: "id",
        platforms: ["web"],
      },
      design: {
        id: "dp-1",
        projectId: PROJECT_ID,
        status: "building",
        platform: "web",
        foundationSlug: null,
        uiStyle: "custom",
        theme: "light",
        layout: "sidebar",
        density: "balanced",
        mode: "reference",
        userBrief: "Ringkas dan nyaman dipakai kasir",
        tokensOverride: {
          designRead:
            "POS operasional untuk kasir warung, gaya bersih utilitarian, dial ENERGY 1 / RHYTHM 2 / MOTION 1.",
          pageSurfaceModes: {
            "layar-kasir": "operate",
          },
        },
        designVersion: 1,
      },
      pages: [
        {
          id: "p-1",
          key: "layar-kasir",
          title: "Layar Kasir",
          purpose: "Mencatat transaksi penjualan harian.",
          route: "/kasir",
          platform: "web",
          featureKeys: ["kasir"],
          sections: ["Header", "Daftar produk"],
          states: ["empty", "loading"],
          notes: null,
          position: 0,
          status: "planned",
          version: 0,
        },
      ],
    });
  });

  it("reads all 7 craft-guides topics via readDesignKitResource and combined MCP server", async () => {
    const ctx = makeCtx();
    const combined = createCombinedMcpServer(ctx);
    const handlers = (
      combined as unknown as {
        _requestHandlers: Map<string, (req: unknown) => Promise<unknown>>;
      }
    )._requestHandlers;

    for (const topic of CRAFT_GUIDE_TOPICS) {
      const uri = `vibekit://designkit/craft-guides/${topic}`;
      const direct = await readDesignKitResource(uri, ctx.auth);
      expect(direct.contents[0]?.mimeType).toBe("text/markdown");
      expect((direct.contents[0]?.text ?? "").length).toBeGreaterThan(80);

      const viaCombined = (await handlers.get("resources/read")!({
        method: "resources/read",
        params: { uri },
      })) as { contents: Array<{ text: string }> };
      expect(viaCombined.contents[0]?.text).toBe(direct.contents[0]?.text);
    }
  });

  it("exposes craft_contract in get_design_context, surface_mode + craft_checklist in get_next_design_work, and craft_score in save_design_page", async () => {
    const ctx = makeCtx();
    const contextRes = await getDesignContextTool.execute(
      { project_id: PROJECT_ID },
      ctx,
    );
    expect(contextRes.isError).toBeFalsy();
    const ctxData = contextRes.structuredContent?.data as {
      craft_contract?: {
        design_read?: string | null;
        hard_gate_rules?: string[];
        guide_resource_uris?: Record<string, string>;
      };
      design_md_base?: string;
    };
    expect(ctxData.craft_contract?.design_read).toContain("ENERGY 1");
    expect(ctxData.craft_contract?.guide_resource_uris?.surfaces).toBe(
      "vibekit://designkit/craft-guides/surfaces",
    );
    expect(ctxData.design_md_base).toContain("Mode Permukaan");
    expect(ctxData.design_md_base).toContain("Anti-Slop & Impeccable");

    mockClaimWork.mockResolvedValueOnce({
      ok: true,
      work: {
        type: "draft",
        page: {
          key: "layar-kasir",
          title: "Layar Kasir",
          purpose: "Mencatat transaksi penjualan harian.",
          route: "/kasir",
          platform: "web",
          featureKeys: ["kasir"],
          sections: ["Header", "Daftar produk"],
          states: ["empty", "loading"],
          notes: null,
          version: 0,
        },
        comments: [],
      },
    });
    const workRes = await getNextDesignWorkTool.execute(
      { project_id: PROJECT_ID },
      ctx,
    );
    expect(workRes.isError).toBeFalsy();
    const workData = workRes.structuredContent?.data as {
      work?: {
        page?: { surface_mode?: string };
        craft_checklist?: string[];
      };
    };
    expect(workData.work?.page?.surface_mode).toBe("operate");
    expect(
      workData.work?.craft_checklist?.some((line) => line.includes("OPERATE")),
    ).toBe(true);

    // save_design_page surfaces Hard Gate errors and clean Craft Score
    mockSaveDesignPageTx.mockResolvedValueOnce({
      ok: false,
      code: "VALIDATION_FAILED",
      lint: {
        errors: [
          {
            rule: "L25",
            message: "Em dash ditemukan.",
            count: 1,
            hint: "Hapus em dash.",
            priority: "P0",
          },
        ],
        warnings: [],
        info: [],
      },
      sanitized: [],
    });
    const rejectedSave = await saveDesignPageTool.execute(
      {
        project_id: PROJECT_ID,
        page_key: "layar-kasir",
        html: "<main><h1>Kasir — Demo</h1><p>Teks contoh yang panjang agar lebih dari seratus karakter secara penuh.</p></main>",
        summary: "Uji em dash",
      },
      ctx,
    );
    expect(rejectedSave.isError).toBe(true);
    expect(rejectedSave.structuredContent?.code).toBe("VALIDATION_FAILED");

    mockSaveDesignPageTx.mockResolvedValueOnce({
      ok: true,
      version: 1,
      page: { status: "drafted" },
      lint: {
        errors: [],
        warnings: [],
        info: [],
        craftScore: {
          score: 100,
          grade: "A",
          surfaceMode: "operate",
          counts: { p0: 0, p1: 0, p2: 0 },
        },
      },
      sanitized: [],
    });
    const cleanSave = await saveDesignPageTool.execute(
      {
        project_id: PROJECT_ID,
        page_key: "layar-kasir",
        html: "<main><h1>Kasir Toko</h1><p>Catat transaksi harian toko cabang lengkap dan akurat.</p><button type='button'>Simpan</button></main>",
        summary: "Draft layar kasir bersih",
      },
      ctx,
    );
    expect(cleanSave.isError).toBeFalsy();
    expect(cleanSave.structuredContent?.data).toMatchObject({
      craft_score: { score: 100, grade: "A", surfaceMode: "operate" },
    });
  });

  it("supports all 10 Impeccable revision presets cleanly in applyCraftRevisionPreset", () => {
    expect(CRAFT_REVISION_PRESETS).toHaveLength(10);
    for (const preset of CRAFT_REVISION_PRESETS) {
      const first = applyCraftRevisionPreset("", preset);
      expect(first).toContain(preset.tag);
      expect(first.length).toBeLessThanOrEqual(500);
      // Applying the same preset twice does not duplicate its tag
      const second = applyCraftRevisionPreset(first, preset);
      expect(second.split(preset.tag).length - 1).toBe(1);
    }
  });

  it("detects bracketed Impeccable preset tags in revision comments and enriches get_next_design_work revise output", async () => {
    const guidance = buildRevisionPresetGuidance(
      [
        { text: "[distill] Hapus kartu bersarang di bagian ringkasan" },
        { text: "[Distill] Duplikat tag harus diabaikan" },
        { text: "[Audit] Periksa target sentuh dan kontras tombol bayar" },
      ],
      "id",
    );
    expect(guidance.detectedPresets).toEqual(["Distill", "Audit"]);
    expect(guidance.recommendedGuideUris).toEqual([
      "vibekit://designkit/craft-guides/layout",
      "vibekit://designkit/craft-guides/a11y",
    ]);
    expect(guidance.checklistItems).toHaveLength(2);
    expect(guidance.checklistItems[0]).toContain("[Distill]");
    expect(guidance.checklistItems[0]).toContain(
      "vibekit://designkit/craft-guides/layout",
    );
    expect(guidance.checklistItems[1]).toContain("[Audit]");
    expect(guidance.checklistItems[1]).toContain(
      "vibekit://designkit/craft-guides/a11y",
    );

    const ctx = makeCtx();
    mockClaimWork.mockResolvedValueOnce({
      ok: true,
      work: {
        type: "revise",
        page: {
          key: "layar-kasir",
          title: "Layar Kasir",
          purpose: "Mencatat transaksi penjualan harian.",
          route: "/kasir",
          platform: "web",
          featureKeys: ["kasir"],
          sections: ["Header", "Daftar produk"],
          states: ["empty", "loading"],
          notes: null,
          version: 1,
          html: "<main><h1>Kasir</h1><button type='button'>Bayar</button></main>",
        },
        comments: [
          {
            id: "c-1",
            vkId: "vk-1",
            tag: "section",
            textSnippet: "Ringkasan",
            text: "[Distill] Sederhanakan tampilan kartu",
            fromVersion: 1,
          },
          {
            id: "c-2",
            vkId: "vk-2",
            tag: "button",
            textSnippet: "Bayar",
            text: "[Audit] Cek focus-visible dan kontras",
            fromVersion: 1,
          },
        ],
        commentAttachments: [],
      },
    });

    const reviseRes = await getNextDesignWorkTool.execute(
      { project_id: PROJECT_ID },
      ctx,
    );
    expect(reviseRes.isError).toBeFalsy();
    const reviseData = reviseRes.structuredContent?.data as {
      work?: {
        type?: string;
        detected_revision_presets?: string[];
        craft_checklist?: string[];
      };
    };
    expect(reviseData.work?.type).toBe("revise");
    expect(reviseData.work?.detected_revision_presets).toEqual([
      "Distill",
      "Audit",
    ]);
    const checklistJoined = (reviseData.work?.craft_checklist ?? []).join("\n");
    expect(checklistJoined).toContain("Preset [Distill]");
    expect(checklistJoined).toContain("Preset [Audit]");
    expect(checklistJoined).toContain("vibekit://designkit/craft-guides/layout");
    expect(checklistJoined).toContain("vibekit://designkit/craft-guides/a11y");
  });

  it("includes StrictMode-safe React/Next.js motion primitives blueprint in vibekit://designkit/craft-guides/motion", async () => {
    const md = getCraftGuideMarkdown("motion");
    expect(md).toBeTruthy();

    const resourceRes = await readDesignKitResource(
      "vibekit://designkit/craft-guides/motion",
      makeCtx().auth,
    );
    const resourceText = resourceRes.contents[0]?.text ?? "";
    expect(resourceText).toBe(md);

    for (const token of [
      "MotionProvider",
      "SplitWordsHeading",
      "RevealCard",
      "RevealSection",
      "refreshKey",
      "gsap.registerPlugin(ScrollTrigger)",
      "gsap.context",
      "ctx.revert()",
      "usePathname",
      "ScrollTrigger.refresh()",
      "whileInView",
      "amount: 0.12",
      "whileHover",
      "useReducedMotion",
      "(hover: hover) and (pointer: fine)",
      "document.querySelectorAll",
    ]) {
      expect(resourceText).toContain(token);
    }
  });

  it("exposes has_sandbox_code and sandbox_code in get_design_page", async () => {
    const sampleTsx =
      'export default function Demo(){ return <main><h1>Demo</h1></main>; }';
    mockGetSummary.mockResolvedValueOnce({
      project: { id: PROJECT_ID, title: "Demo", language: "id" },
      design: { status: "building", platform: "web" },
      pages: [],
    });
    mockGetDesignPageWithVersions.mockResolvedValueOnce({
      page: {
        key: "beranda",
        title: "Beranda",
        purpose: "Halaman utama",
        route: "/",
        platform: "web",
        status: "drafted",
        sections: ["Hero"],
        states: [],
      },
      html: "<main><h1>Demo</h1></main>",
      sandboxCode: sampleTsx,
      hasSandboxCode: true,
      version: 1,
      lint: null,
    });

    const res = await getDesignPageTool.execute(
      { project_id: PROJECT_ID, page_key: "beranda" },
      makeCtx(),
    );
    expect(res.isError).not.toBe(true);
    const data = (
      res.structuredContent as {
        data?: { has_sandbox_code?: boolean; sandbox_code?: string };
      }
    )?.data;
    expect(data?.has_sandbox_code).toBe(true);
    expect(data?.sandbox_code).toBe(sampleTsx);
  });
});
