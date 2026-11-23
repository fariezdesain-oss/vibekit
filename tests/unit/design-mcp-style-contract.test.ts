import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { generateDesignMd } from "@/design/design-md";
import { CHART_KINDS } from "@/design/styles/kit/charts";
import { ICON_NAMES } from "@/design/styles/kit/icons";
import { STYLE_KIT_VERSION } from "@/design/styles/kit/registry";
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
        uiStyle: "manga",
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
    expect(data.ui_style.slug).toBe("manga");
    expect(kit.version).toBe(STYLE_KIT_VERSION);
    expect(kit.class_contract.classes.length).toBeGreaterThanOrEqual(5);
    expect(Object.keys(kit.icon_library)).toHaveLength(ICON_NAMES.length);
    expect(Object.keys(kit.chart_snippets)).toHaveLength(CHART_KINDS.length);
    expect(kit.dials).toEqual({ energy: 3, rhythm: 3, motion: 2 });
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

  it("reads vibekit://project/<id>/design/style-reference via resources and combined server while keeping 27 tools", async () => {
    const templates = listDesignKitResourceTemplates();
    expect(templates.map((t) => t.uriTemplate)).toContain(
      "vibekit://project/{project_id}/design/style-reference",
    );

    const resource = await readDesignKitResource(
      `vibekit://project/${PROJECT_ID}/design/style-reference`,
      createCtx().auth,
    );
    expect(resource.contents[0]?.mimeType).toBe("text/html");
    expect(resource.contents[0]?.text).toContain("vk-sec-identitas");
    expect(resource.contents[0]?.text).toContain("Manga");

    const combined = createCombinedMcpServer(createCtx());
    const handlers = (
      combined as unknown as {
        _requestHandlers: Map<string, (req: unknown) => Promise<unknown>>;
      }
    )._requestHandlers;
    const toolsRes = (await handlers.get("tools/list")!({
      method: "tools/list",
    })) as { tools: unknown[] };
    expect(toolsRes.tools).toHaveLength(27);

    const readRes = (await handlers.get("resources/read")!({
      method: "resources/read",
      params: { uri: `vibekit://project/${PROJECT_ID}/design/style-reference` },
    })) as { contents: Array<{ text: string }> };
    expect(readRes.contents[0]?.text).toContain("vk-sec-tabel");
  });

  it("generateDesignMd includes ## Style Kit table and html_contract rule 10 forbids invented stats while allowing data-sample", () => {
    const tokens = resolveDesignTokens(ramp, null, "material-you");
    const md = generateDesignMd({
      projectTitle: "Kasir Warung",
      platform: "web",
      foundation: ramp,
      uiStyle: "material-you",
      tokens,
      pages: [],
    });
    expect(md).toContain("## Style Kit");
    expect(md).toContain(STYLE_KIT_VERSION);
    expect(md).toContain(".vk-btn");

    const idContract = getHtmlContract("web", "id");
    const enContract = getHtmlContract("web", "en");
    expect(idContract).toContain("data-sample");
    expect(idContract).toContain("DILARANG");
    expect(idContract).toContain("SOC 2");
    expect(enContract).toContain("data-sample");
    expect(enContract).toContain("FORBIDDEN");
    expect(enContract).toContain("SOC 2");
  });
});
