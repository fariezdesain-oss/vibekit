import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildFigmaVariablesJson } from "@/design/figma-tokens";
import { lintDesignPage } from "@/design/lint";
import { buildClientPrototypeViewerHtml } from "@/design/prototype-viewer";
import { renderFrameHtml } from "@/design/render";
import {
  extractCssClassNames,
  sanitizeDesignCss,
  sanitizeDesignHtml,
} from "@/design/sanitize";
import { resolveDesignTokens } from "@/design/tokens";
import {
  buildCuratedFontStack,
  extractPrimaryFontName,
  isCuratedGoogleFont,
  listCuratedGoogleFontsByRole,
} from "@/design/typography";
import { saveDesignPlanSchema } from "@/lib/schemas/design";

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

describe("DesignKit Fase 1 — Figma-grade visual quality & client handoff", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listDesignReferencesForProjectMock.mockResolvedValue([]);
    getProjectStructureMock.mockResolvedValue({ features: [] });
    listPrdForProjectMock.mockResolvedValue({ sections: [] });
  });

  it("validates curated typography across Mode Bebas and Preset Styles", () => {
    expect(isCuratedGoogleFont("Instrument Serif")).toBe(true);
    expect(isCuratedGoogleFont("bricolage grotesque")).toBe(true);
    expect(isCuratedGoogleFont("Evil Font URL")).toBe(false);

    const roles = listCuratedGoogleFontsByRole();
    expect(roles.display).toContain("Instrument Serif");
    expect(roles.body).toContain("Inter");
    expect(roles.mono).toContain("Geist Mono");

    const customTokens = resolveDesignTokens(
      null,
      {
        typography: {
          display: "Instrument Serif",
          body: "Inter",
          mono: "Geist Mono",
        },
      },
      "custom",
    );
    expect(extractPrimaryFontName(customTokens.font.display)).toBe("Instrument Serif");
    expect(customTokens.font.display).toBe(
      buildCuratedFontStack("Instrument Serif", "display"),
    );

    const presetNative = resolveDesignTokens(null, null, "glassmorphism");
    const presetOverride = resolveDesignTokens(
      null,
      { typography: { display: "Sora", body: "Onest" } },
      "glassmorphism",
    );
    expect(extractPrimaryFontName(presetNative.font.display)).toBe(
      "Plus Jakarta Sans",
    );
    expect(extractPrimaryFontName(presetOverride.font.display)).toBe("Sora");
    expect(extractPrimaryFontName(presetOverride.font.body)).toBe("Onest");

    const parsedPlan = saveDesignPlanSchema.safeParse({
      project_id: "11111111-1111-4111-8111-111111111111",
      typography: { display: "instrument serif", body: "inter" },
      shared_css: ".brand-shell { display: grid; gap: 16px; }",
      pages: [
        {
          key: "beranda",
          title: "Beranda",
          purpose: "Halaman utama produk untuk klien.",
          route: "/",
          feature_keys: ["beranda"],
          sections: ["Header", "Hero"],
          states: [],
        },
      ],
    });
    expect(parsedPlan.success).toBe(true);
    if (parsedPlan.success) {
      expect(parsedPlan.data.typography?.display).toBe("Instrument Serif");
      expect(parsedPlan.data.typography?.body).toBe("Inter");
    }

    const rejectedPlan = saveDesignPlanSchema.safeParse({
      project_id: "11111111-1111-4111-8111-111111111111",
      typography: { display: "NotInAllowlistFont", body: "Inter" },
      pages: [
        {
          key: "beranda",
          title: "Beranda",
          purpose: "Halaman utama produk untuk klien.",
          route: "/",
          feature_keys: ["beranda"],
          sections: ["Header", "Hero"],
          states: [],
        },
      ],
    });
    expect(rejectedPlan.success).toBe(false);
  });

  it("preserves rich chart/vector SVG tags while blocking unsafe external SVG/HTML vectors", () => {
    const clean = sanitizeDesignHtml(`
      <main>
        <h1>Analitik Penjualan</h1>
        <svg viewBox="0 0 320 120" width="320" height="120" class="vk-chart">
          <defs>
            <radialGradient id="rg1" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#22d3a6" stop-opacity="0.8" />
              <stop offset="100%" stop-color="#22d3a6" stop-opacity="0" />
            </radialGradient>
            <clipPath id="clip1"><rect x="0" y="0" width="320" height="120" /></clipPath>
            <mask id="m1" x="0" y="0" width="320" height="120"><rect x="0" y="0" width="320" height="120" fill="#fff" /></mask>
          </defs>
          <ellipse cx="160" cy="60" rx="80" ry="30" fill="url(#rg1)" clip-path="url(#clip1)" mask="url(#m1)" />
          <path d="M10 90 L80 40" stroke="https://evil.example/paint" clip-path="url(https://evil.example/clip)" />
          <text x="160" y="64" text-anchor="middle" font-size="14">Rp <tspan font-weight="700">12,4 jt</tspan></text>
          <foreignObject><script>alert(1)</script></foreignObject>
        </svg>
      </main>
    `);

    expect(clean.html).toContain("<ellipse");
    expect(clean.html).toContain("<radialGradient");
    expect(clean.html).toContain("<clipPath");
    expect(clean.html).toContain("<mask");
    expect(clean.html).toContain("<text");
    expect(clean.html).toContain("<tspan");
    expect(clean.html).toContain('clip-path="url(#clip1)"');
    expect(clean.html).toContain('mask="url(#m1)"');
    expect(clean.html).not.toContain("https://evil.example/paint");
    expect(clean.html).not.toContain("https://evil.example/clip");
    expect(clean.html).not.toContain("https://evil.example");
    expect(clean.html).not.toContain("<foreignobject");
    expect(clean.html).not.toContain("<script");
  });

  it("sanitizes shared_css, extracts class names, and injects #vk-shared in Custom Mode and Preset Styles", () => {
    const rawShared = `
      .app-topbar { display: flex; justify-content: space-between; background: var(--vk-color-surface); }
      .metric-tile { border: 1px solid var(--vk-color-border); background-image: url("https://evil.example/bg.png"); }
    `;
    const sanitized = sanitizeDesignCss(rawShared);
    expect(sanitized.css).toContain(".app-topbar");
    expect(sanitized.css).not.toContain("https://evil.example");
    expect(extractCssClassNames(sanitized.css)).toEqual([
      "app-topbar",
      "metric-tile",
    ]);

    const tokens = resolveDesignTokens(null, { sharedCss: sanitized.css }, "custom");
    const customFrame = renderFrameHtml({
      sanitizedHtml: '<main class="app-topbar"><h1>Dashboard</h1></main>',
      tokens,
      platform: "web",
      uiStyle: "custom",
      sharedCss: sanitized.css,
    });
    expect(customFrame.html).toContain(`<style id="vk-shared">${sanitized.css}</style>`);
    expect(customFrame.html.indexOf('id="vk-style"')).toBeLessThan(
      customFrame.html.indexOf('id="vk-shared"'),
    );

    const presetFrame = renderFrameHtml({
      sanitizedHtml: '<main class="app-topbar nb-card"><h1>Kasir</h1></main>',
      tokens: resolveDesignTokens(null, { sharedCss: sanitized.css }, "neo-brutalism"),
      platform: "web",
      uiStyle: "neo-brutalism",
      sharedCss: sanitized.css,
    });
    expect(presetFrame.html).toContain(`<style id="vk-shared">${sanitized.css}</style>`);
  });

  it("emits non-blocking L24 (Custom Mode), L31 (shared_css reuse), and L32 (responsive) warnings with clear hints", () => {
    const sharedCss =
      ".app-shell { display: grid; } .top-header { display: flex; }";
    const missingSharedHtml = sanitizeDesignHtml(`
      <style>
        .box { padding: 16px; }
        button:hover { opacity: 0.9; }
      </style>
      <main>
        <h1>Ringkasan Penjualan Toko</h1>
        <p>${"Data penjualan harian tercatat otomatis untuk seluruh cabang toko ritel modern hari ini. ".repeat(6)}</p>
        <svg width="24" height="24"><path d="M4 12h16" /></svg>
        <button type="button">Tambah</button>
      </main>
    `);

    const warnResult = lintDesignPage({
      html: missingSharedHtml.html,
      cssText: missingSharedHtml.cssText,
      sharedCss,
      visibleText: missingSharedHtml.visibleText,
      plannedStates: [],
      platform: "web",
      uiStyle: "custom",
      sanitized: missingSharedHtml.sanitized,
    });
    expect(warnResult.errors).toEqual([]);
    expect(warnResult.warnings.some((w) => w.rule === "L24")).toBe(true);
    expect(warnResult.warnings.some((w) => w.rule === "L31")).toBe(true);
    expect(warnResult.warnings.some((w) => w.rule === "L32")).toBe(true);

    const compliantHtml = sanitizeDesignHtml(`
      <style>
        @media (max-width: 768px) { .app-shell { grid-template-columns: 1fr; } }
        button:hover { opacity: 0.9; }
      </style>
      <main class="app-shell">
        <header class="top-header">
          <h1>Ringkasan Penjualan Toko</h1>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h16" /></svg>
          <button type="button">Tambah</button>
        </header>
        <p>${"Data penjualan harian tercatat otomatis untuk seluruh cabang toko ritel modern hari ini. ".repeat(6)}</p>
      </main>
    `);

    const cleanResult = lintDesignPage({
      html: compliantHtml.html,
      cssText: compliantHtml.cssText,
      sharedCss,
      visibleText: compliantHtml.visibleText,
      plannedStates: [],
      platform: "web",
      uiStyle: "custom",
      sanitized: compliantHtml.sanitized,
    });
    expect(cleanResult.warnings.some((w) => w.rule === "L24")).toBe(false);
    expect(cleanResult.warnings.some((w) => w.rule === "L31")).toBe(false);
    expect(cleanResult.warnings.some((w) => w.rule === "L32")).toBe(false);
  });

  it("forwards typography and shared_css across save_design_plan, get_design_context, and get_next_design_work", async () => {
    const projectId = "11111111-1111-4111-8111-111111111111";
    const ctx = {
      auth: { tokenId: "t-1", userId: "u-1", scopedProjectId: null },
      appBaseUrl: "http://localhost:3000",
      deps: { authenticate: vi.fn(), listProjects: vi.fn() },
    };
    const sharedCss = ".vkx-shell { display: grid; } .vkx-nav { display: flex; }";

    getDesignProjectSummaryForUserMock.mockResolvedValue({
      project: { id: projectId, title: "Figma Grade SaaS", language: "id" },
      prdComplete: true,
      prdCompleteness: { done: ["overview"], missing: [] },
      design: {
        id: "dp-1",
        projectId,
        platform: "web",
        foundationSlug: null,
        uiStyle: "custom",
        tokensOverride: {
          typography: { display: "Instrument Serif", body: "Inter", mono: "Geist Mono" },
          sharedCss,
        },
        userBrief: "Minimalist luxury SaaS",
        designNotes: null,
        status: "planning",
        planApprovedAt: null,
      },
      pages: [
        {
          id: "p-1",
          key: "beranda",
          title: "Beranda",
          route: "/",
          purpose: "Ringkasan eksekutif",
          featureKeys: ["beranda"],
          sections: ["Topbar", "KPI Grid"],
          states: ["empty"],
          notes: null,
          status: "planned",
          version: 0,
          html: null,
          openComments: 0,
        },
      ],
      counts: { planned: 1, drafted: 0, revising: 0, approved: 0 },
    });

    const { saveDesignPlanTool } = await import(
      "@/mcp/designkit/tools/save-design-plan"
    );
    const { getDesignContextTool } = await import(
      "@/mcp/designkit/tools/get-design-context"
    );
    const { getNextDesignWorkTool } = await import(
      "@/mcp/designkit/tools/get-next-design-work"
    );

    const ctxRes = await getDesignContextTool.execute({ project_id: projectId }, ctx);
    const ctxData = (
      ctxRes.structuredContent as {
        data?: {
          typography?: { display?: string; body?: string; mono?: string };
          curated_fonts?: { display?: string[] };
          shared_css?: string;
          shared_css_classes?: string[];
        };
      }
    )?.data;
    expect(ctxData?.typography?.display).toBe("Instrument Serif");
    expect(ctxData?.curated_fonts?.display).toContain("Bricolage Grotesque");
    expect(ctxData?.shared_css).toBe(sharedCss);
    expect(ctxData?.shared_css_classes).toEqual(["vkx-shell", "vkx-nav"]);

    saveDesignPlanTxMock.mockResolvedValue({
      ok: true,
      pages: [{ key: "beranda" }],
      status: "plan_ready",
      customPaletteSaved: false,
      typographySaved: true,
      sharedCssSaved: true,
    });
    const saveRes = await saveDesignPlanTool.execute(
      {
        project_id: projectId,
        typography: { display: "Instrument Serif", body: "Inter" },
        shared_css: sharedCss,
        pages: [
          {
            key: "beranda",
            title: "Beranda",
            purpose: "Ringkasan eksekutif produk.",
            route: "/",
            feature_keys: ["beranda"],
            sections: ["Topbar", "KPI Grid"],
            states: ["empty"],
          },
        ],
      },
      ctx,
    );
    expect(saveDesignPlanTxMock).toHaveBeenCalledWith(
      expect.objectContaining({
        typography: { display: "Instrument Serif", body: "Inter" },
        sharedCss,
      }),
    );
    expect(
      (
        saveRes.structuredContent as {
          data?: { typography_saved?: boolean; shared_css_saved?: boolean };
        }
      )?.data?.shared_css_saved,
    ).toBe(true);

    getDesignProjectSummaryForUserMock.mockResolvedValue({
      project: { id: projectId, title: "Figma Grade SaaS", language: "id" },
      prdComplete: true,
      prdCompleteness: { done: ["overview"], missing: [] },
      design: {
        id: "dp-1",
        projectId,
        platform: "web",
        foundationSlug: null,
        uiStyle: "custom",
        tokensOverride: {
          typography: { display: "Instrument Serif", body: "Inter" },
          sharedCss,
        },
        userBrief: null,
        designNotes: null,
        status: "building",
        planApprovedAt: new Date().toISOString(),
      },
      pages: [
        {
          id: "p-1",
          key: "beranda",
          title: "Beranda",
          route: "/",
          purpose: "Ringkasan eksekutif",
          featureKeys: ["beranda"],
          sections: ["Topbar", "KPI Grid"],
          states: ["empty"],
          notes: null,
          status: "planned",
          version: 0,
          html: null,
          openComments: 0,
        },
      ],
      counts: { planned: 1, drafted: 0, revising: 0, approved: 0 },
    });
    claimNextDesignWorkTxMock.mockResolvedValue({
      ok: true,
      work: {
        type: "draft",
        page: {
          key: "beranda",
          title: "Beranda",
          purpose: "Ringkasan eksekutif",
          route: "/",
          platform: "web",
          featureKeys: ["beranda"],
          sections: ["Topbar", "KPI Grid"],
          states: ["empty"],
          notes: null,
        },
        comments: [],
      },
    });
    const workRes = await getNextDesignWorkTool.execute({ project_id: projectId }, ctx);
    const brief = (
      workRes.structuredContent as {
        data?: {
          work?: {
            design_brief?: {
              typography?: { display?: string };
              shared_css?: string;
              shared_css_classes?: string[];
            };
          };
        };
      }
    )?.data?.work?.design_brief;
    expect(brief?.typography?.display).toBe("Instrument Serif");
    expect(brief?.shared_css).toBe(sharedCss);
    expect(brief?.shared_css_classes).toEqual(["vkx-shell", "vkx-nav"]);
  });

  it("builds W3C Figma Variables JSON and XSS-safe offline Prototype Viewer HTML", () => {
    const tokens = resolveDesignTokens(
      null,
      { typography: { display: "Outfit", body: "Inter", mono: "Fira Code" } },
      "custom",
    );
    const figmaDoc = buildFigmaVariablesJson({
      projectTitle: "Studio Klien",
      platform: "web",
      uiStyle: "custom",
      tokens,
      exportedAt: "2026-11-28T00:00:00.000Z",
    });
    expect(figmaDoc.$metadata.format).toBe("w3c-design-tokens");
    expect(figmaDoc.typography.fontFamily.display.$value).toBe("Outfit");
    expect(figmaDoc.typography.fontFamily.mono.$value).toBe("Fira Code");
    expect(figmaDoc.color.chart[1].$type).toBe("color");

    const viewerHtml = buildClientPrototypeViewerHtml({
      projectTitle: "Studio <script>Klien",
      platform: "web",
      uiStyleName: "Bebas",
      pages: [
        {
          key: "beranda",
          title: "Beranda </script>",
          route: "/",
          platform: "web",
          file: "pages/beranda.html",
          standaloneHtml:
            '<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'none\'"></head><body><main><h1>Halo</h1><button data-link="kasir">Ke Kasir</button></main></body></html>',
        },
      ],
      language: "id",
    });

    expect(viewerHtml).not.toContain("Studio <script>Klien");
    expect(viewerHtml).not.toContain("Beranda </script>");
    expect(viewerHtml).toContain("\\u003c/script\\u003e");
    const pagesScriptMatch =
      /<script type="application\/json" id="vk-prototype-pages">([\s\S]*?)<\/script>/.exec(
        viewerHtml,
      );
    expect(pagesScriptMatch).not.toBeNull();
    const embeddedPages = JSON.parse(pagesScriptMatch![1]!) as Array<{
      key: string;
      html: string;
    }>;
    expect(embeddedPages[0]?.html).toContain('id="vk-proto-bridge"');
    expect(embeddedPages[0]?.html).toContain("#vk-close");
    expect(embeddedPages[0]?.html).toContain('.vk-confirm[data-open="true"]');
    expect(viewerHtml).toContain('id="vk-shared-motion-runtime"');
    expect(viewerHtml).not.toContain("\u2014");
  });
});
