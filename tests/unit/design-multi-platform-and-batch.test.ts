import { unzipSync, strFromU8 } from "fflate";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  designPages,
  designProjects,
  features,
  projects,
} from "@/db/schema";

const { mockSelect, mockInsert, mockGetSummary } = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockInsert: vi.fn(),
  mockGetSummary: vi.fn(),
}));

vi.mock("@/db/client", () => ({
  getDb: vi.fn(),
  withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      select: mockSelect,
      insert: mockInsert,
      update: vi.fn(),
      delete: vi.fn(),
      execute: vi.fn(),
    }),
}));

vi.mock("@/db/repositories/design-projects-repo", () => ({
  getDesignProjectSummaryForUser: mockGetSummary,
  listDesignProjectsForMcp: vi.fn().mockResolvedValue([]),
}));

import { addDesignPagesTx } from "@/db/repositories/design-pages-repo";
import {
  computeFrameLayout,
  getFrameBoxMetrics,
  resolveFrameViewportForPage,
} from "@/design/canvas-flow";
import { generateDesignMd } from "@/design/design-md";
import { buildDesignExportZip } from "@/design/export";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { renderCssVariables } from "@/design/tokens";
import { addDesignPagesSchema } from "@/lib/schemas/design";
import { createCombinedMcpServer } from "@/mcp/combined-server";
import { createDesignKitMcpServer } from "@/mcp/designkit/server";
import { addDesignPagesTool } from "@/mcp/designkit/tools/add-design-pages";
import { handleScopedMcpHttpRequest } from "@/mcp/http-handler";
import { shouldApplyReactWebUiGuidance } from "@/mcp/tools/get-next-task";
import type { McpToolExecutionContext } from "@/mcp/types";

describe("DesignKit Option 2: multi-platform ('both'), higher limits, and batch add_design_pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("registers add_design_pages on both DesignKit and Combined MCP servers and validates 1..20 batch size", async () => {
    expect(addDesignPagesSchema.safeParse({ project_id: "11111111-1111-4111-8111-111111111111", pages: [] }).success).toBe(false);
    const twentyPages = Array.from({ length: 20 }, (_, i) => ({
      key: `page-${i + 1}`,
      title: `Page ${i + 1}`,
      purpose: "Menampilkan alur utama halaman desain.",
      route: `/p-${i + 1}`,
      platform: "web" as const,
      feature_keys: ["kasir"],
      sections: ["Header", "Konten"],
      states: ["empty" as const],
    }));
    expect(
      addDesignPagesSchema.safeParse({
        project_id: "11111111-1111-4111-8111-111111111111",
        pages: twentyPages,
      }).success,
    ).toBe(true);
    expect(
      addDesignPagesSchema.safeParse({
        project_id: "11111111-1111-4111-8111-111111111111",
        pages: [
          ...twentyPages,
          { ...twentyPages[0]!, key: "page-21", route: "/p-21" },
        ],
      }).success,
    ).toBe(false);

    const listRes = await handleScopedMcpHttpRequest(
      new Request("http://localhost:3000/api/designkit/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          Authorization: "Bearer vk_test",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      }),
      {
        requiredScope: "designkit",
        createServer: createDesignKitMcpServer,
        authenticateScoped: async () => ({
          ok: true,
          context: {
            tokenId: "tok-1",
            userId: "user-1",
            scopedProjectId: null,
            scopes: ["designkit"],
          },
        }),
      },
    );
    const dkJson = (await listRes.json()) as {
      result?: { tools?: Array<{ name: string }> };
    };
    expect(dkJson.result?.tools?.map((t) => t.name)).toContain("add_design_pages");

    const combinedRes = await handleScopedMcpHttpRequest(
      new Request("http://localhost:3000/api/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          Authorization: "Bearer vk_test",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
      }),
      {
        requiredScope: "vibekit",
        createServer: createCombinedMcpServer,
        authenticateScoped: async () => ({
          ok: true,
          context: {
            tokenId: "tok-2",
            userId: "user-1",
            scopedProjectId: null,
            scopes: ["vibekit", "designkit"],
          },
        }),
      },
    );
    const combinedJson = (await combinedRes.json()) as {
      result?: { tools?: Array<{ name: string }> };
    };
    expect(combinedJson.result?.tools?.map((t) => t.name)).toContain(
      "add_design_pages",
    );
  });

  it("inserts mixed web & mobile pages atomically via addDesignPagesTx and addDesignPagesTool", async () => {
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return { limit: async () => [{ id: "proj-1" }] };
          }
          if (table === designProjects) {
            return {
              limit: async () => [
                {
                  id: "dp-1",
                  projectId: "proj-1",
                  platform: "both",
                  status: "building",
                },
              ],
            };
          }
          if (table === designPages) {
            return Promise.resolve([
              { key: "web-home", platform: "web", position: 0 },
            ]);
          }
          if (table === features) {
            return Promise.resolve([
              { key: "kasir", parentId: null },
              { key: "kurir", parentId: null },
            ]);
          }
          return Promise.resolve([]);
        },
      }),
    }));

    mockInsert.mockImplementation((table: unknown) => ({
      values: (vals: unknown) => ({
        returning: async () => {
          if (table === designPages && Array.isArray(vals)) {
            return vals.map((item, idx) => ({ id: `page-${idx + 2}`, ...item }));
          }
          return [{ id: 100 }];
        },
      }),
    }));

    const added = await addDesignPagesTx({
      userId: "user-1",
      projectId: "proj-1",
      source: "mcp",
      pages: [
        {
          key: "web-kasir",
          title: "Kasir Web",
          purpose: "Layar kasir utama untuk web browser.",
          route: "/kasir",
          platform: "web",
          feature_keys: ["kasir"],
          sections: ["Header", "Grid Produk"],
          states: ["empty"],
        },
        {
          key: "mobile-kurir",
          title: "Kurir Mobile",
          purpose: "Layar daftar pengantaran kurir di ponsel.",
          route: "/m/kurir",
          platform: "mobile",
          feature_keys: ["kurir"],
          sections: ["Top Bar", "Daftar Antar"],
          states: ["empty", "loading"],
        },
      ],
    });

    expect(added.ok).toBe(true);
    if (added.ok) {
      expect(added.pages).toHaveLength(2);
      expect(added.pages[0]?.position).toBe(1);
      expect(added.pages[1]?.position).toBe(2);
      expect(added.pages[1]?.platform).toBe("mobile");
      expect(added.totalPages).toBe(3);
    }

    mockGetSummary.mockResolvedValue({
      project: {
        id: "11111111-1111-4111-8111-111111111111",
        title: "OmniApp",
        language: "id",
      },
      design: { status: "building", platform: "both" },
      pages: [],
      counts: { planned: 0, drafted: 1, revising: 0, approved: 0 },
    });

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

    const toolRes = await addDesignPagesTool.execute(
      {
        project_id: "11111111-1111-4111-8111-111111111111",
        pages: [
          {
            key: "mobile-kurir",
            title: "Kurir Mobile",
            purpose: "Layar daftar pengantaran kurir di ponsel.",
            route: "/m/kurir",
            platform: "mobile",
            feature_keys: ["kurir"],
            sections: ["Top Bar", "Daftar Antar"],
            states: ["empty"],
          },
        ],
      },
      ctx,
    );
    expect(toolRes.isError).not.toBe(true);
    const structured = toolRes.structuredContent as {
      data?: { added_count?: number; total_pages?: number };
    };
    expect(structured.data?.added_count).toBe(1);
    expect(structured.data?.total_pages).toBe(2);
  });

  it("computes mixed-width canvas boxes and per-page viewports on platform='both'", () => {
    const pages = [
      { key: "web-dash", platform: "web" as const },
      { key: "mobile-scan", platform: "mobile" as const },
    ];
    const webMetrics = getFrameBoxMetrics("web", "desktop");
    const mobileMetrics = getFrameBoxMetrics("mobile", "mobile_390");

    expect(resolveFrameViewportForPage("mobile", "desktop")).toBe("mobile_390");
    expect(resolveFrameViewportForPage("web", "mobile_390")).toBe("desktop");

    const boxes = computeFrameLayout(pages, "both", "desktop", 56, 40, 64);
    expect(boxes[0]).toMatchObject({
      pageKey: "web-dash",
      x: 40,
      width: webMetrics.outerWidth,
      height: webMetrics.outerHeight,
    });
    expect(boxes[1]).toMatchObject({
      pageKey: "mobile-scan",
      x: 40 + webMetrics.outerWidth + 56,
      width: mobileMetrics.outerWidth,
      height: mobileMetrics.outerHeight,
    });
  });

  it("generates DESIGN.md, CSS safe-area variables, ZIP export manifest, and VibeKit UI task routing cleanly for platform='both'", () => {
    const foundation = DEFAULT_DESIGN_FOUNDATIONS[0]!;
    const cssCustom = renderCssVariables(foundation.tokens, "both", "custom");
    const cssKit = renderCssVariables(foundation.tokens, "both", "neo-brutalism");
    expect(cssCustom).toContain("--vk-safe-top: 47px;");
    expect(cssKit).toContain("--vk-safe-bottom: 34px;");

    const md = generateDesignMd({
      projectTitle: "OmniPOS",
      platform: "both",
      foundation,
      uiStyle: "custom",
      tokens: foundation.tokens,
      pages: [
        {
          key: "web-kasir",
          title: "Kasir Web",
          route: "/",
          platform: "web",
          purpose: "Layar utama kasir desktop.",
          status: "approved",
          version: 1,
        },
        {
          key: "mobile-kurir",
          title: "Kurir Mobile",
          route: "/m/kurir",
          platform: "mobile",
          purpose: "Layar pengantaran ponsel.",
          status: "approved",
          version: 1,
        },
      ],
    });
    expect(md).toContain("- **Platform:** WEB + MOBILE");
    expect(md).toContain("| `web-kasir` | Kasir Web | `/` | Web |");
    expect(md).toContain("| `mobile-kurir` | Kurir Mobile | `/m/kurir` | Mobile |");

    const zipBytes = buildDesignExportZip({
      projectTitle: "OmniPOS",
      platform: "both",
      foundation,
      uiStyle: "custom",
      tokens: foundation.tokens,
      pages: [
        {
          key: "web-kasir",
          title: "Kasir Web",
          route: "/",
          platform: "web",
          purpose: "Layar kasir.",
          status: "approved",
          version: 1,
          html: "<main><h1>Kasir Web</h1><p>Konten web kasir yang cukup panjang.</p></main>",
        },
        {
          key: "mobile-kurir",
          title: "Kurir Mobile",
          route: "/m/kurir",
          platform: "mobile",
          purpose: "Layar kurir.",
          status: "approved",
          version: 1,
          html: '<div class="vk-screen"><h1>Kurir Mobile</h1><p>Daftar pengantaran aktif.</p></div>',
        },
      ],
    });
    const unzipped = unzipSync(zipBytes);
    const manifest = JSON.parse(strFromU8(unzipped["manifest.json"]!)) as {
      platform: string;
      pages: Array<{ key: string; platform: string }>;
    };
    expect(manifest.platform).toBe("both");
    expect(manifest.pages).toMatchObject([
      { key: "web-kasir", platform: "web" },
      { key: "mobile-kurir", platform: "mobile" },
    ]);

    // Task routing differentiates Web React vs Mobile Expo inside a Web+Mobile project
    expect(shouldApplyReactWebUiGuidance(["web", "mobile"], "web")).toBe(true);
    expect(shouldApplyReactWebUiGuidance(["web", "mobile"], "mobile")).toBe(false);
  });
});
