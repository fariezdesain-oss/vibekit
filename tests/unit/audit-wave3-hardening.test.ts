import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { lintDesignPage } from "@/design/lint";
import { collectLintContext } from "@/design/lint/context";
import { buildClientPrototypeViewerHtml } from "@/design/prototype-viewer";
import { sanitizeDesignCss, sanitizeDesignHtml } from "@/design/sanitize";
import { createCombinedMcpServer } from "@/mcp/combined-server";
import { handleOAuthMcpHttpRequest } from "@/mcp/oauth-http-handler";
import { startProjectSchema } from "@/lib/schemas/project";

describe("Audit Wave 3 hardening regressions", () => {
  it("sanitizeDesignCss fails closed on malformed CSS and records invalid-css without leaking unsafe URLs", () => {
    const res = sanitizeDesignCss(
      `div[x=y { background: url("https://evil.example/bad.png"); } .ok-card { color: var(--vk-color-text); }`,
    );
    expect(res.css).toBe("");
    expect(res.sanitized.some((s) => s.removed === "invalid-css")).toBe(true);
  });

  it("sanitizeDesignHtml validates bare data-vk-modal IDs before normalizing to #modal-id", () => {
    const safe = sanitizeDesignHtml(
      `<button type="button" data-vk-modal="modal-edit">Edit</button>`,
    );
    expect(safe.html).toContain('data-vk-target="#modal-edit"');

    const unsafe = sanitizeDesignHtml(
      `<button type="button" data-vk-modal="javascript:alert(1)">Bad</button>`,
    );
    expect(unsafe.html).not.toContain("data-vk-target");
    expect(unsafe.html).not.toContain("javascript:");
  });

  it("collectLintContext counts inline L37 img width/height as sized and detects inline L38 uniform pill & default AI gradients", () => {
    const ctx = collectLintContext({
      html: `<main>
        <img src="data:image/png;base64,AAAA" alt="Logo" style="width:120px;height:40px" />
        <div class="card" style="border-radius:9999px;background-image:linear-gradient(90deg,#6366f1,#8b5cf6)">Demo</div>
      </main>`,
      cssText: "",
      visibleText: "Sarah Chen dan John Doe menggunakan Acme Corp",
      plannedStates: [],
      platform: "web",
      uiStyle: "custom",
      sanitized: [],
    });
    expect(ctx.unsizedMediaCount).toBe(0);
    expect(ctx.excessiveUniformPillCount).toBe(1);
    expect(ctx.defaultAiGradientCount).toBe(1);
    expect(ctx.fillerDataHits).toBe(3);
  });

  it("combined MCP server includes /attachments resource per project alongside prd/structure/tasks", async () => {
    const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
    const res = await handleOAuthMcpHttpRequest(
      new Request("https://vibekit.app/api/oauth/all/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          Authorization: "Bearer vko_test",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "resources/list",
          params: {},
        }),
      }),
      {
        endpointPath: "/api/oauth/all/mcp",
        requiredScopes: ["vibekit", "designkit"],
        createServer: createCombinedMcpServer,
        authenticateOAuth: async () => ({
          ok: true,
          context: {
            tokenId: "tok-1",
            userId: "u-1",
            scopedProjectId: PROJECT_ID,
            scopes: ["vibekit", "designkit"],
          },
        }),
      },
      {
        authenticate: async () => null,
        listProjects: async () => [
          {
            id: PROJECT_ID,
            title: "Kasir",
            stage: "idea",
            progress: { todo: 0, in_progress: 0, done: 0, failed: 0 },
          },
        ],
      },
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      result?: { resources?: Array<{ uri: string }> };
    };
    const uris = json.result?.resources?.map((r) => r.uri) ?? [];
    expect(uris).toContain(`vibekit://project/${PROJECT_ID}/attachments`);
    expect(
      startProjectSchema.safeParse({ idea: "A".repeat(100_001) }).success,
    ).toBe(false);
    expect(
      startProjectSchema.safeParse({ idea: "A".repeat(50_000) }).success,
    ).toBe(true);
  });

  it("emits explicit L21 warning when CSS parsing fails (invalid-css)", () => {
    const res = lintDesignPage({
      html: `<main><h1>Dashboard</h1><p>Ringkasan penjualan harian toko sembako dan daftar pesanan masuk terbaru.</p><button type="button">Tambah</button></main>`,
      cssText: "",
      visibleText:
        "Dashboard Ringkasan penjualan harian toko sembako dan daftar pesanan masuk terbaru.",
      plannedStates: [],
      platform: "web",
      uiStyle: "custom",
      sanitized: [{ removed: "invalid-css", count: 1 }],
    });
    expect(res.warnings.some((w) => w.rule === "L21")).toBe(true);
    expect(res.info?.some((i) => i.rule === "L21")).toBe(true);
  });

  it("L34 exempts active nav/tab indicators and uniform 4-side borders while still flagging decorative card stripes", () => {
    const ctx = collectLintContext({
      html: `<main>
        <nav><a class="tab active" style="border-left:4px solid #065f4b" aria-current="page">Ringkasan</a></nav>
        <div class="box" style="border:2px solid #cbd5e1;border-left:4px solid #065f4b">Box</div>
        <div class="card" style="border-left:4px solid #2563eb">Dekoratif</div>
      </main>`,
      cssText: `.nav-tab.active { border-left: 4px solid var(--vk-color-accent); }`,
      visibleText: "Ringkasan Box Dekoratif",
      plannedStates: [],
      platform: "web",
      uiStyle: "custom",
      sanitized: [],
    });
    expect(ctx.decorativeLeftStripeCount).toBe(1);
  });

  it("L37 scopes CSS aspect-ratio coverage to matching selectors rather than clearing unrelated imgs page-wide", () => {
    const scopedCtx = collectLintContext({
      html: `<main>
        <div class="avatar"><img src="data:image/png;base64,AAAA" alt="Avatar" /></div>
        <section><img src="data:image/png;base64,AAAA" alt="Banner" /></section>
      </main>`,
      cssText: `.avatar img { aspect-ratio: 1 / 1; }`,
      visibleText: "Avatar Banner",
      plannedStates: [],
      platform: "web",
      uiStyle: "custom",
      sanitized: [],
    });
    expect(scopedCtx.unsizedMediaCount).toBe(1);

    const globalCtx = collectLintContext({
      html: `<main>
        <div class="avatar"><img src="data:image/png;base64,AAAA" alt="Avatar" /></div>
        <section><img src="data:image/png;base64,AAAA" alt="Banner" /></section>
      </main>`,
      cssText: `img { aspect-ratio: 16 / 9; }`,
      visibleText: "Avatar Banner",
      plannedStates: [],
      platform: "web",
      uiStyle: "custom",
      sanitized: [],
    });
    expect(globalCtx.unsizedMediaCount).toBe(0);
  });

  it("buildClientPrototypeViewerHtml deduplicates identical Style Kit CSS into #vk-shared-styles", () => {
    const sharedKitCss = ".nb-card-marker-unique { border: 2px solid #000; }";
    const mkDoc = (title: string) =>
      `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="script-src 'none'"><style id="vk-kit">${sharedKitCss}</style></head><body><main><h1>${title}</h1></main></body></html>`;

    const viewerHtml = buildClientPrototypeViewerHtml({
      projectTitle: "Kasir",
      platform: "web",
      uiStyleName: "Neo Brutalism",
      pages: [
        {
          key: "beranda",
          title: "Beranda",
          route: "/",
          platform: "web",
          file: "pages/beranda.html",
          standaloneHtml: mkDoc("Beranda"),
        },
        {
          key: "produk",
          title: "Produk",
          route: "/produk",
          platform: "web",
          file: "pages/produk.html",
          standaloneHtml: mkDoc("Produk"),
        },
      ],
    });

    const occurrences = viewerHtml.split(".nb-card-marker-unique").length - 1;
    expect(occurrences).toBe(1);
    expect(viewerHtml).toContain('id="vk-shared-styles"');
    expect(viewerHtml).toContain("/*VK_SHARED_KIT_CSS*/");
  });

  it("enforces Wave 3 UI/hook guards in useProjectEvents, PageFocusModal, and AreaCommentComposer", () => {
    const eventsHook = fs.readFileSync(
      path.resolve(process.cwd(), "src/hooks/useProjectEvents.ts"),
      "utf8",
    );
    expect(eventsHook).toContain("refetchOnWindowFocus: false");
    expect(eventsHook).toContain("refetchOnReconnect: false");

    const focusModal = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/design/PageFocusModal.tsx"),
      "utf8",
    );
    expect(focusModal).toContain("trapDialogTabKey");
    expect(focusModal).toContain('!isCustomDesignUiStyle(uiStyle) && page.status !== "planned"');

    const composer = fs.readFileSync(
      path.resolve(
        process.cwd(),
        "src/components/design/AreaCommentComposer.tsx",
      ),
      "utf8",
    );
    expect(composer).toContain("pendingTargets.pageKey !== prevPageKey");
    expect(composer).toContain("latestPageKeyRef");
  });
});
