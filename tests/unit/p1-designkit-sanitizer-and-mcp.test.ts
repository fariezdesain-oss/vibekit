import { beforeEach, describe, expect, it, vi } from "vitest";
import { designPages, projects } from "@/db/schema";
import { getFrameInspectorScript } from "@/design/inspector-script";
import { sanitizeDesignHtml } from "@/design/sanitize";
import { createDesignCommentSchema } from "@/lib/schemas/design";

const { mockSelect, mockGetSummary, mockSavePage } = vi.hoisted(() => ({
  mockSelect: vi.fn(),
  mockGetSummary: vi.fn(),
  mockSavePage: vi.fn(),
}));

vi.mock("@/db/client", () => ({
  getDb: () => ({
    select: mockSelect,
  }),
  withTransaction: vi.fn(),
}));

vi.mock("@/db/repositories/design-projects-repo", () => ({
  getDesignProjectSummaryForUser: mockGetSummary,
}));

vi.mock("@/db/repositories/design-pages-repo", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/db/repositories/design-pages-repo")>();
  return {
    ...actual,
    saveDesignPageTx: mockSavePage,
  };
});

import { getDesignPageWithVersions } from "@/db/repositories/design-pages-repo";
import { createDesignKitMcpServer } from "@/mcp/designkit/server";
import { getDesignPageTool } from "@/mcp/designkit/tools/get-design-page";
import { listDesignCommentsTool } from "@/mcp/designkit/tools/list-design-comments";
import { saveDesignPageTool } from "@/mcp/designkit/tools/save-design-page";
import type { McpToolExecutionContext } from "@/mcp/types";

describe("P1-13 / P1-14: DesignKit CSS var()/image()/style sanitizer, inspector escaping, and MCP/API consistency", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("preserves safe CSS custom properties and var() fallbacks while blocking unsafe var()/image() URLs and nested <style> duplication", () => {
    const html = `
      <!doctype html>
      <html>
        <head>
          <style>
            :root { --vk-card-pad: 16px; --evil-var: url("https://evil.example/v.png"); }
            .card {
              background: var(--vk-color-surface);
              color: var(--vk-missing, #111827);
              border-color: var(--a, var(--b, #2563eb));
              padding: var(--vk-card-pad);
            }
            .leak-var { background-image: var(--x, url("https://evil.example/leak.png")); }
            .leak-img { background-image: image("https://evil.example/img.png"); }
          </style>
        </head>
        <body>
          <main>
            <style>.inner-once { margin: 8px; }</style>
            <div class="card" style="background: var(--vk-color-surface); --local-gap: 12px;">
              Konten kartu utama
            </div>
          </main>
        </body>
      </html>
    `;

    const res = sanitizeDesignHtml(html);

    expect(res.html).toMatch(/--vk-card-pad:\s*16px/);
    expect(res.html).toContain("var(--vk-color-surface)");
    expect(res.html).toMatch(/var\(--vk-missing,\s*#111827\)/);
    expect(res.html).toMatch(/var\(--a,\s*var\(--b,\s*#2563eb\)\)/);
    expect(res.html).not.toMatch(/evil\.example/i);
    expect(res.html).not.toContain("--evil-var");
    expect(res.html).not.toMatch(/\.leak-var\s*\{[^}]*var\(/i);
    expect(res.html).not.toMatch(/\.leak-img\s*\{[^}]*image\(/i);

    const innerMatches = res.html.match(/\.inner-once/g) ?? [];
    expect(innerMatches).toHaveLength(1);
  });

  it("escapes inspector querySelector arguments and restricts createDesignCommentSchema vk_id", () => {
    const script = getFrameInspectorScript();
    expect(script).toContain("CSS.escape");

    expect(
      createDesignCommentSchema.safeParse({
        vk_id: "v12",
        tag: "button",
        text: "Perbesar tombol ini.",
      }).success,
    ).toBe(true);
    expect(
      createDesignCommentSchema.safeParse({
        vk_id: "frame",
        tag: "screen",
        text: "Tambahkan footer.",
      }).success,
    ).toBe(true);
    expect(
      createDesignCommentSchema.safeParse({
        vk_id: 'v1"][onclick="alert(1)',
        tag: "button",
        text: "Injected vk_id.",
      }).success,
    ).toBe(false);
  });

  it("getDesignPageWithVersions returns null when an explicit version number does not exist", async () => {
    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) return { limit: async () => [{ id: "proj-1" }] };
          if (table === designPages) {
            return {
              limit: async () => [
                {
                  id: "page-1",
                  key: "beranda",
                  version: 3,
                  html: "<main>v3</main>",
                  lint: { errors: [], warnings: [] },
                },
              ],
            };
          }
          return {
            orderBy: async () => [
              { id: "ver-3", version: 3, html: "<main>v3</main>", lint: { errors: [], warnings: [] } },
              { id: "ver-2", version: 2, html: "<main>v2</main>", lint: { errors: [], warnings: [] } },
            ],
          };
        },
      }),
    }));

    const missingVer = await getDesignPageWithVersions(
      "u-1",
      "proj-1",
      "beranda",
      99,
    );
    expect(missingVer).toBeNull();
  });

  it("DesignKit MCP tools enforce assertAllowedDesignStage, preserve save_design_page stage errors, and ListResources uses listDesignProjects", async () => {
    const ctx: McpToolExecutionContext = {
      auth: {
        userId: "u-1",
        tokenId: "t-1",
        scopes: ["designkit"],
        scopedProjectId: "11111111-1111-4111-8111-111111111111",
      },
      appBaseUrl: "http://localhost:3000",
      deps: {
        authenticate: vi.fn(),
        listProjects: vi.fn().mockResolvedValue([]),
        listDesignProjects: vi.fn().mockResolvedValue([
          { id: "11111111-1111-4111-8111-111111111111", title: "Proyek Desain" },
        ]),
      },
    };

    mockGetSummary.mockResolvedValue({
      project: { id: "11111111-1111-4111-8111-111111111111", title: "P" },
      design: null,
      pages: [],
    });

    const pageRes = await getDesignPageTool.execute(
      {
        project_id: "11111111-1111-4111-8111-111111111111",
        page_key: "beranda",
      },
      ctx,
    );
    expect(pageRes.isError).toBe(true);
    expect(JSON.stringify(pageRes.content)).toContain("DESIGN_NOT_READY");

    const commentsRes = await listDesignCommentsTool.execute(
      { project_id: "11111111-1111-4111-8111-111111111111" },
      ctx,
    );
    expect(commentsRes.isError).toBe(true);
    expect(JSON.stringify(commentsRes.content)).toContain("DESIGN_NOT_READY");

    mockGetSummary.mockResolvedValue({
      project: { id: "11111111-1111-4111-8111-111111111111", title: "P" },
      design: { status: "building" },
      pages: [],
    });
    mockSavePage.mockResolvedValue({
      ok: false,
      code: "FORBIDDEN_STAGE",
    });

    const saveRes = await saveDesignPageTool.execute(
      {
        project_id: "11111111-1111-4111-8111-111111111111",
        page_key: "beranda",
        html: "<main><h1>Halaman Utama</h1><p>Deskripsi konten halaman yang cukup panjang.</p></main>",
        summary: "Draft beranda.",
      },
      ctx,
    );
    expect(saveRes.isError).toBe(true);
    expect(JSON.stringify(saveRes.content)).toContain("FORBIDDEN_STAGE");
    expect(JSON.stringify(saveRes.content)).not.toContain("tidak ditemukan");

    const server = createDesignKitMcpServer(ctx);
    const handlers = (
      server as unknown as {
        _requestHandlers: Map<string, (req: unknown) => Promise<unknown>>;
      }
    )._requestHandlers;
    const listHandler = handlers.get("resources/list");
    expect(listHandler).toBeDefined();
    const listResult = (await listHandler!({
      method: "resources/list",
    })) as { resources: Array<{ uri: string }> };
    expect(ctx.deps.listDesignProjects).toHaveBeenCalledWith(
      "u-1",
      "11111111-1111-4111-8111-111111111111",
    );
    expect(listResult.resources).toHaveLength(1);
  });

  it("preserves SVG linearGradient/stop attrs and valid data-vk-target on re-sanitization while blocking -moz-image-set external URLs", () => {
    const html = `
      <style>
        .bg { background-image: -moz-image-set(url("https://evil.example/a.png") 1x); }
      </style>
      <main>
        <svg viewBox="0 0 24 24">
          <defs>
            <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="0%" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#2563eb" stop-opacity="0.8" />
            </linearGradient>
          </defs>
        </svg>
        <a href="#" data-vk-target="/dashboard">Buka</a>
      </main>
    `;
    const first = sanitizeDesignHtml(html);
    expect(first.html).toContain('id="grad1"');
    expect(first.html).toContain('stop-color="#2563eb"');
    expect(first.html).toContain('data-vk-target="/dashboard"');
    expect(first.html).not.toMatch(/evil\.example/i);

    const second = sanitizeDesignHtml(first.html);
    expect(second.html).toContain('data-vk-target="/dashboard"');
  });
});
