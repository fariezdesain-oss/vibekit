import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { generateDesignMd } from "@/design/design-md";
import { resolveDesignUiStyleBySlug } from "@/design/styles/catalog";
import { CHART_KINDS } from "@/design/styles/kit/charts";
import { ICON_NAMES } from "@/design/styles/kit/icons";
import { STYLE_KIT_VERSION, resolveStyleKit } from "@/design/styles/kit/registry";
import { resolveDesignTokens } from "@/design/tokens";

const {
  mockGetSummary,
  mockResolveFoundation,
  mockListPrd,
  mockGetStructure,
  mockListReferences,
  mockClaimWork,
} = vi.hoisted(() => ({
  mockGetSummary: vi.fn(),
  mockResolveFoundation: vi.fn(),
  mockListPrd: vi.fn(),
  mockGetStructure: vi.fn(),
  mockListReferences: vi.fn(),
  mockClaimWork: vi.fn(),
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

vi.mock("@/db/repositories/design-pages-repo", () => ({
  claimNextDesignWorkTx: mockClaimWork,
  getDesignPageWithVersions: vi.fn(),
}));

import { createCombinedMcpServer } from "@/mcp/combined-server";
import { getHtmlContract } from "@/mcp/designkit/instructions";
import {
  listDesignKitResourceTemplates,
  readDesignKitResource,
} from "@/mcp/designkit/resources";
import { getDesignContextTool } from "@/mcp/designkit/tools/get-design-context";
import { getNextDesignWorkTool } from "@/mcp/designkit/tools/get-next-design-work";
import { getTaskDesignTool } from "@/mcp/tools/get-task-design";
import type { McpToolExecutionContext } from "@/mcp/types";

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";

function createCtx(): McpToolExecutionContext {
  return {
    auth: {
      userId: "user-1",
      tokenId: "token-1",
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

describe("DesignKit MCP Style Kit contract & resources", () => {
  const ramp = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "ramp")!;

  beforeEach(() => {
    vi.clearAllMocks();
    mockResolveFoundation.mockResolvedValue(ramp);
    mockListPrd.mockResolvedValue({ sections: [] });
    mockGetStructure.mockResolvedValue({ features: [] });
    mockListReferences.mockResolvedValue([]);
    mockGetSummary.mockResolvedValue({
      project: {
        id: PROJECT_ID,
        title: "Kasir Warung",
        language: "id",
      },
      prdComplete: true,
      prdCompleteness: { done: ["overview"], missing: [] },
      design: {
        status: "building",
        platform: "web",
        foundationSlug: ramp.slug,
        uiStyle: "neo-brutalism",
        tokensOverride: null,
        userBrief: null,
        designNotes: null,
      },
      pages: [],
      counts: { planned: 1, drafted: 0, revising: 0, approved: 0 },
    });
  });

  it("get_design_context returns ui_style.kit with version, class_contract, 24 icons, 5 charts, dials, rationale, and resource URI", async () => {
    const res = await getDesignContextTool.execute(
      { project_id: PROJECT_ID },
      createCtx(),
    );
    expect(res.isError).toBeFalsy();
    const data = (
      res.structuredContent as {
        data: {
          ui_style: {
            slug: string;
            kit: {
              version: string;
              class_contract: { classes: unknown[] };
              icon_library: Record<string, string>;
              chart_snippets: Record<string, string>;
              dials: { energy: number; rhythm: number; motion: number };
              rationale: Record<string, string>;
              reference_resource_uri: string;
            };
          };
        };
      }
    ).data;

    const kit = data.ui_style.kit;
    expect(data.ui_style.slug).toBe("neo-brutalism");
    expect(kit.version).toBe(STYLE_KIT_VERSION);
    expect(kit.class_contract.classes.length).toBeGreaterThanOrEqual(5);
    expect(Object.keys(kit.icon_library)).toHaveLength(ICON_NAMES.length);
    expect(Object.keys(kit.chart_snippets)).toHaveLength(CHART_KINDS.length);
    expect(kit.dials).toEqual(resolveStyleKit("neo-brutalism").dials);
    expect(Object.keys(kit.rationale)).toEqual([
      "color",
      "type",
      "icon",
      "depth",
      "motion",
    ]);
    expect(kit.reference_resource_uri).toBe(
      `vibekit://project/${PROJECT_ID}/design/style-reference`,
    );
  });

  it("get_next_design_work includes compact ui_style.kit.class_contract < 4 KB", async () => {
    mockClaimWork.mockResolvedValue({
      ok: true,
      work: {
        type: "draft",
        page: {
          key: "kasir",
          title: "Layar Kasir",
          purpose: "Catat transaksi",
          route: "/kasir",
          featureKeys: ["kasir"],
          sections: ["Ringkasan"],
          states: ["empty"],
          notes: null,
        },
        comments: [],
      },
    });

    const res = await getNextDesignWorkTool.execute(
      { project_id: PROJECT_ID },
      createCtx(),
    );
    expect(res.isError).toBeFalsy();

    const brief = (
      res.structuredContent as {
        data: {
          work: {
            design_brief: {
              ui_style: {
                kit: {
                  version: string;
                  class_contract: unknown;
                  reference_resource_uri: string;
                };
              };
            };
          };
        };
      }
    ).data.work.design_brief;

    const contractBytes = Buffer.byteLength(
      JSON.stringify(brief.ui_style.kit.class_contract),
      "utf8",
    );
    expect(brief.ui_style.kit.version).toBe(STYLE_KIT_VERSION);
    expect(contractBytes).toBeLessThan(4096);
    expect(brief.ui_style.kit.reference_resource_uri).toBe(
      `vibekit://project/${PROJECT_ID}/design/style-reference`,
    );
  });

  it("reads vibekit://project/<id>/design/style-reference via resources and combined server while keeping 28 tools", async () => {
    const templates = listDesignKitResourceTemplates();
    expect(templates.map((t) => t.uriTemplate)).toContain(
      "vibekit://project/{project_id}/design/style-reference",
    );

    const resource = await readDesignKitResource(
      `vibekit://project/${PROJECT_ID}/design/style-reference`,
      createCtx().auth,
    );
    expect(resource.contents[0]?.mimeType).toBe("text/html");
    expect(resource.contents[0]?.text).toContain('id="foundation"');
    expect(resource.contents[0]?.text).toContain("NB Kit");

    const combined = createCombinedMcpServer(createCtx());
    const handlers = (
      combined as unknown as {
        _requestHandlers: Map<string, (req: unknown) => Promise<unknown>>;
      }
    )._requestHandlers;
    const toolsRes = (await handlers.get("tools/list")!({
      method: "tools/list",
    })) as { tools: unknown[] };
    expect(toolsRes.tools).toHaveLength(30);

    const readRes = (await handlers.get("resources/read")!({
      method: "resources/read",
      params: { uri: `vibekit://project/${PROJECT_ID}/design/style-reference` },
    })) as { contents: Array<{ text: string }> };
    expect(readRes.contents[0]?.text).toContain('id="diagram"');
  });

  it("generateDesignMd includes ## Style Kit table and supports null optional Color Palette", () => {
    const tokens = resolveDesignTokens(null, null, "claymorphism");
    const md = generateDesignMd({
      projectTitle: "Kasir Warung",
      platform: "web",
      foundation: null,
      uiStyle: "claymorphism",
      backgroundPattern: "bubbles",
      tokens,
      pages: [],
    });
    expect(md).toContain("## Style Kit");
    expect(md).toContain(STYLE_KIT_VERSION);
    expect(md).toContain("Warna Asli Gaya");
    expect(md).toContain("Gelembung (`bubbles`)");
    expect(md).toContain("**Pola Latar Aktif:** `bubbles`");
    expect(md).toContain(".cl-btn");

    const idContract = getHtmlContract("web", "id");
    const enContract = getHtmlContract("web", "en");
    expect(idContract).toContain("data-sample");
    expect(idContract).toContain("DILARANG");
    expect(idContract).toContain("SOC 2");
    expect(enContract).toContain("data-sample");
    expect(enContract).toContain("FORBIDDEN");
    expect(enContract).toContain("SOC 2");
  });

  it("keeps effectLevel, css_variables, and DESIGN.md consistent across get_design_context, get_next_design_work, get_task_design, and design-md resource", async () => {
    mockGetStructure.mockResolvedValue({
      features: [{ title: "Kasir & Transaksi Harian", key: "kasir" }],
    });
    mockListReferences.mockResolvedValue([
      {
        id: "ref-1",
        filename: "kasir-ref.md",
        mimeType: "text/markdown",
        kind: "text",
        sizeBytes: 32,
        dataBase64: null,
        textContent: "Tabel kasir ringkas.",
        createdAt: "2026-11-22T00:00:00.000Z",
      },
    ]);
    mockGetSummary.mockResolvedValue({
      project: {
        id: PROJECT_ID,
        title: "Kasir Warung",
        language: "id",
      },
      prdComplete: true,
      prdCompleteness: { done: ["overview"], missing: [] },
      design: {
        status: "building",
        platform: "web",
        foundationSlug: ramp.slug,
        uiStyle: "neo-brutalism",
        tokensOverride: { backgroundPattern: "dots", backgroundPatternTone: "colored" },
        userBrief: "Prioritaskan alur kasir 1 layar.",
        designNotes: "Pakai tabel rapat.",
      },
      pages: [
        {
          key: "kasir",
          title: "Layar Kasir",
          route: "/kasir",
          purpose: "Catat transaksi",
          status: "approved",
          version: 1,
          sections: ["Ringkasan"],
          states: ["empty"],
          html: "<main><h1>Kasir</h1></main>",
        },
      ],
      counts: { planned: 1, drafted: 0, revising: 0, approved: 1 },
    });
    mockClaimWork.mockResolvedValue({
      ok: true,
      work: {
        type: "draft",
        page: {
          key: "laporan",
          title: "Laporan",
          purpose: "Rekap harian",
          route: "/laporan",
          featureKeys: ["kasir"],
          sections: ["Ringkasan"],
          states: ["empty"],
          notes: null,
        },
        comments: [],
      },
    });

    const ctx = createCtx();
    const [contextRes, workRes, taskDesignRes, mdRes] = await Promise.all([
      getDesignContextTool.execute({ project_id: PROJECT_ID }, ctx),
      getNextDesignWorkTool.execute({ project_id: PROJECT_ID }, ctx),
      getTaskDesignTool.execute({ project_id: PROJECT_ID }, ctx),
      readDesignKitResource(`vibekit://project/${PROJECT_ID}/design-md`, ctx.auth),
    ]);

    const contextData = (contextRes.structuredContent as {
      data: {
        foundation: { css_variables: string; font_display_name: string };
        color_palette: { font_display_name: string } | null;
        design_md_base: string;
        ui_style: { kit: { effect_budget: { level: string } } };
      };
    }).data;
    const workData = (workRes.structuredContent as {
      data: {
        work: {
          design_brief: {
            foundation: { font_display: string };
            ui_style: { kit: { effect_budget: { level: string } } };
          };
        };
      };
    }).data;
    const taskData = (taskDesignRes.structuredContent as { data: { css_variables: string; design_md: string } }).data;
    const resourceMd = mdRes.contents[0]!.text;
    const nbStyle = resolveDesignUiStyleBySlug("neo-brutalism");

    expect(contextData.ui_style.kit.effect_budget.level).toBe("calm");
    expect(workData.work.design_brief.ui_style.kit.effect_budget.level).toBe("calm");
    expect(contextData.foundation.font_display_name).toBe(nbStyle.fontDisplayName);
    if (contextData.color_palette) {
      expect(contextData.color_palette.font_display_name).toBe(nbStyle.fontDisplayName);
    }
    expect(workData.work.design_brief.foundation.font_display).toBe(nbStyle.fontDisplayName);
    expect(taskData.css_variables).toBe(contextData.foundation.css_variables);
    expect(taskData.design_md).toBe(contextData.design_md_base);
    expect(taskData.design_md).toContain(`font display \`${nbStyle.fontDisplayName}\``);
    expect(taskData.design_md).toContain("**Pola Latar Aktif:** `dots`");
    expect(resourceMd).toBe(contextData.design_md_base);
    expect(taskData.design_md).toContain("Prioritaskan alur kasir 1 layar.");
    expect(taskData.design_md).toContain("`kasir-ref.md`");
  });

  it("exposes available_pages and separate create/update/delete CRUD modal snippets in get_next_design_work, and audits broken modal/nav links", async () => {
    const { auditPrototypeAndCrudLinks } = await import("@/design/prototype-audit");
    mockGetSummary.mockResolvedValue({
      project: { id: PROJECT_ID, title: "Kasir Warung", language: "id" },
      prdComplete: true,
      prdCompleteness: { done: ["overview"], missing: [] },
      design: {
        status: "building",
        platform: "web",
        foundationSlug: ramp.slug,
        uiStyle: "neo-brutalism",
        tokensOverride: null,
        userBrief: null,
        designNotes: null,
      },
      pages: [
        { key: "login", title: "Login", route: "/login", purpose: "Masuk", status: "drafted", version: 1, sections: ["Form"], states: ["error"] },
        { key: "kasir", title: "Kasir", route: "/kasir", purpose: "Transaksi", status: "planned", version: 0, sections: ["Keranjang"], states: ["empty"] },
      ],
      counts: { planned: 1, drafted: 1, revising: 0, approved: 0 },
    });
    mockClaimWork.mockResolvedValue({
      ok: true,
      work: {
        type: "draft",
        page: { key: "kasir", title: "Kasir", purpose: "Transaksi", route: "/kasir", featureKeys: ["kasir"], sections: ["Keranjang"], states: ["empty"], notes: null },
        comments: [],
      },
    });

    const workRes = await getNextDesignWorkTool.execute({ project_id: PROJECT_ID }, createCtx());
    const brief = (workRes.structuredContent as {
      data: {
        work: {
          design_brief: {
            available_pages: Array<{ key: string; route: string }>;
            ui_style: {
              kit: {
                crud_patterns: {
                  separate_modals_rule: string;
                  create_snippet: string;
                  update_snippet: string;
                  delete_confirm_snippet: string;
                };
              };
            };
          };
        };
      };
    }).data.work.design_brief;

    expect(brief.available_pages.map((p) => p.key)).toEqual(["login", "kasir"]);
    expect(brief.ui_style.kit.crud_patterns.separate_modals_rule).toContain("#modal-tambah-");
    expect(brief.ui_style.kit.crud_patterns.create_snippet).toContain("#modal-tambah-entri");
    expect(brief.ui_style.kit.crud_patterns.update_snippet).toContain("#modal-ubah-entri");
    expect(brief.ui_style.kit.crud_patterns.delete_confirm_snippet).toContain("#modal-hapus-entri");

    const audit = auditPrototypeAndCrudLinks(
      `<main>
        <button type="button">Tambah Barang</button>
        <a href="#modal-ubah-barang">Ubah Barang</a>
        <a href="/tidak-ada" data-vk-target="/tidak-ada">Rute Salah</a>
      </main>`,
      brief.available_pages,
    );
    expect(audit.warnings.length).toBe(3);
  });
});
