import { describe, expect, it } from "vitest";
import type { DesignPageViewItem } from "@/components/design/PlanEditor";
import {
  buildDesignWorkspaceTabs,
  buildStitchAgentPrompt,
  buildStitchQueuePrompt,
  computeDesignProgressHealth,
  computeFrameLayout,
  computeRevisionPopoverPosition,
  DESIGN_PROGRESS_SLOW_MS,
  DESIGN_PROGRESS_STALLED_MS,
  formatElapsedDuration,
  getDesignWorkspaceTurnState,
  getFrameBoxMetrics,
  resolveDefaultDesignWorkspaceTab,
  REVISION_POPOVER_WIDTH,
} from "@/design/canvas-flow";
import { extractFlowEdges } from "@/design/canvas-flow-edges";

function makePage(
  partial: Partial<DesignPageViewItem> & Pick<DesignPageViewItem, "key" | "title" | "route">,
): DesignPageViewItem {
  return {
    id: partial.key,
    key: partial.key,
    title: partial.title,
    purpose: "Halaman uji alur canvas DesignKit",
    route: partial.route,
    featureKeys: ["core"],
    sections: ["header", "main"],
    states: ["empty"],
    notes: null,
    position: partial.position ?? 0,
    status: "drafted",
    html: partial.html ?? null,
    version: 1,
    lint: null,
    openComments: 0,
  };
}

describe("DesignKit Stitch canvas layout, flow connectors, and prompt builder", () => {
  it("computes consistent horizontal left-to-right frame layout boxes", () => {
    const pages = [
      makePage({ key: "login", title: "Masuk", route: "/login" }),
      makePage({ key: "katalog", title: "Katalog", route: "/katalog" }),
      makePage({ key: "detail", title: "Detail", route: "/detail" }),
    ];
    const metrics = getFrameBoxMetrics("web", "desktop");
    const boxes = computeFrameLayout(pages, "web", "desktop", 56, 40, 64);

    expect(boxes).toHaveLength(3);
    expect(boxes[0]).toMatchObject({
      pageKey: "login",
      x: 40,
      y: 64,
      width: metrics.outerWidth,
      height: metrics.outerHeight,
    });
    expect(boxes[1]!.x).toBe(40 + metrics.outerWidth + 56);
    expect(boxes[2]!.x).toBe(40 + 2 * (metrics.outerWidth + 56));
  });

  it("extracts navigation flow edges from data-vk-target, preserves unplanned route stubs, and blocks self-loops", () => {
    const pages = [
      makePage({
        key: "login",
        title: "Masuk",
        route: "/login",
        html: `
          <main data-vk-id="v1">
            <form data-vk-target="/katalog" data-vk-id="v2">
              <button type="submit" data-vk-id="v3">Masuk Sekarang</button>
            </form>
            <a href="#" data-vk-target="/register" data-vk-id="v4">Daftar Admin Baru</a>
            <a href="#bantuan" data-vk-target="#bantuan" data-vk-id="v5">Bantuan</a>
            <a href="#" data-vk-target="/login" data-vk-id="v6">Muat Ulang</a>
          </main>
        `,
      }),
      makePage({
        key: "katalog",
        title: "Katalog Barang",
        route: "/katalog",
        html: `<main data-vk-id="v10"><a href="#" data-vk-target="/login" data-vk-id="v11">Keluar</a></main>`,
      }),
    ];

    const edges = extractFlowEdges(pages);

    expect(
      edges.some(
        (e) =>
          e.fromPageKey === "login" &&
          e.toPageKey === "katalog" &&
          e.label === "Masuk Sekarang",
      ),
    ).toBe(true);

    expect(
      edges.some(
        (e) =>
          e.fromPageKey === "login" &&
          e.toPageKey === null &&
          e.targetRoute === "/register" &&
          e.label === "Daftar Admin Baru",
      ),
    ).toBe(true);

    expect(
      edges.some(
        (e) =>
          e.fromPageKey === "katalog" &&
          e.toPageKey === "login" &&
          e.label === "Keluar",
      ),
    ).toBe(true);

    // No hash-only or self-loop edges
    expect(edges.some((e) => e.fromPageKey === "login" && e.toPageKey === "login")).toBe(
      false,
    );
    expect(edges.some((e) => e.label === "Bantuan")).toBe(false);

    // Case-insensitive role="BUTTON" and <form> submit button without data-vk-target on form
    const roleAndFormEdges = extractFlowEdges([
      makePage({
        key: "p1",
        title: "P1",
        route: "/p1",
        html: `
          <main>
            <div role="BUTTON" data-vk-target="/p2" data-vk-id="v1">Buka P2</div>
            <form data-vk-id="v2">
              <button type="submit" data-vk-target="/p2" data-vk-id="v3">Kirim Form</button>
            </form>
          </main>
        `,
      }),
      makePage({ key: "p2", title: "P2", route: "/p2", html: "<main></main>" }),
    ]);
    expect(roleAndFormEdges.some((e) => e.label === "Buka P2" && e.toPageKey === "p2")).toBe(true);
    expect(roleAndFormEdges.some((e) => e.label === "Kirim Form" && e.kind === "submit")).toBe(true);
  });

  it("builds MCP agent prompts for targeted areas, whole screens, and missing destination routes", () => {
    const areaPrompt = buildStitchAgentPrompt({
      projectId: "proj-1",
      pageKey: "login",
      pageTitle: "Masuk",
      areaLabel: "Area Header",
      instruction: "buat lebih ringkas",
    });
    expect(areaPrompt).toContain("proj-1");
    expect(areaPrompt).toContain("Area Header");
    expect(areaPrompt).toContain("save_design_page");

    const screenPrompt = buildStitchAgentPrompt({
      projectId: "proj-1",
      pageKey: "login",
      pageTitle: "Masuk",
      instruction: "ganti warna tombol utama",
    });
    expect(screenPrompt).toContain("secara menyeluruh");

    const missingScreenPrompt = buildStitchAgentPrompt({
      projectId: "proj-1",
      pageKey: "login",
      pageTitle: "Masuk",
      instruction: "buat halaman daftar admin",
      targetRouteToCreate: "/register",
    });
    expect(missingScreenPrompt).toContain("/register");
    expect(missingScreenPrompt).toContain("get_design_status");
    expect(missingScreenPrompt).toContain("add_design_page");
  });

  it("computes honest User vs Agent turn states and builds batch queue prompts", () => {
    const queuePrompt = buildStitchQueuePrompt({
      projectId: "proj-1",
      openCommentCount: 3,
      plannedCount: 1,
    });
    expect(queuePrompt).toContain("3 komentar revisi terbuka");
    expect(queuePrompt).toContain("get_next_design_work");

    const userReviewTurn = getDesignWorkspaceTurnState({
      projectId: "proj-1",
      status: "building",
      pages: [{ status: "drafted" }, { status: "approved" }],
      openCommentCount: 0,
    });
    expect(userReviewTurn.actor).toBe("user");
    expect(userReviewTurn.bannerStatus).toBe("blocked");
    expect(userReviewTurn.showPrompt).toBe(false);

    const agentRevisionTurn = getDesignWorkspaceTurnState({
      projectId: "proj-1",
      status: "building",
      pages: [{ status: "revising" }, { status: "approved" }],
      openCommentCount: 2,
    });
    expect(agentRevisionTurn.actor).toBe("agent");
    expect(agentRevisionTurn.bannerStatus).toBe("loading");
    expect(agentRevisionTurn.showPrompt).toBe(true);
    expect(agentRevisionTurn.promptText).toContain("2 komentar revisi");
  });

  it("positions the contextual revision popover beside the selected frame/area, flips left near right edges, clamps vertically, and docks bottom on mobile", () => {
    const rightSide = computeRevisionPopoverPosition({
      viewportWidth: 1200,
      viewportHeight: 700,
      frameRect: { left: 80, top: 70, width: 340, height: 480 },
      targetBand: { top: 220, height: 44 },
    });
    expect(rightSide.placement).toBe("right");
    expect(rightSide.left).toBe(80 + 340 + 14);
    expect(rightSide.top).toBeGreaterThanOrEqual(64);
    expect(rightSide.top).toBeLessThan(300);

    const flippedLeft = computeRevisionPopoverPosition({
      viewportWidth: 1000,
      viewportHeight: 700,
      frameRect: { left: 560, top: 80, width: 340, height: 480 },
      targetBand: { top: 620, height: 40 },
    });
    expect(flippedLeft.placement).toBe("left");
    expect(flippedLeft.left).toBe(560 - REVISION_POPOVER_WIDTH - 14);
    expect(flippedLeft.top).toBeLessThanOrEqual(700 - 276 - 12);

    const mobileDock = computeRevisionPopoverPosition({
      viewportWidth: 390,
      viewportHeight: 700,
      frameRect: { left: 20, top: 60, width: 340, height: 480 },
    });
    expect(mobileDock.placement).toBe("bottom");

    const mobileMetrics = getFrameBoxMetrics("mobile", "mobile_390");
    const webMobileMetrics = getFrameBoxMetrics("web", "mobile_390");
    expect(mobileMetrics.headerHeightPx).toBe(
      webMobileMetrics.headerHeightPx + 22,
    );
    expect(mobileMetrics.outerHeight).toBe(
      webMobileMetrics.outerHeight + 22,
    );
  });

  it("defaults workspace tab to plan during planning/plan_ready and orders tabs as Rencana, Canvas, DESIGN.md", () => {
    expect(resolveDefaultDesignWorkspaceTab("planning")).toBe("plan");
    expect(resolveDefaultDesignWorkspaceTab("plan_ready")).toBe("plan");
    expect(resolveDefaultDesignWorkspaceTab("building")).toBe("canvas");
    expect(resolveDefaultDesignWorkspaceTab("done")).toBe("canvas");

    expect(buildDesignWorkspaceTabs(7)).toEqual([
      { id: "plan", label: "Rencana (7)" },
      { id: "canvas", label: "Canvas" },
      { id: "designmd", label: "DESIGN.md" },
    ]);
    expect(buildDesignWorkspaceTabs(0)).toEqual([
      { id: "plan", label: "Rencana (0)" },
      { id: "canvas", label: "Canvas" },
      { id: "designmd", label: "DESIGN.md" },
    ]);
  });

  it("computes active, slow, stalled, and idle progress health states for DesignKit", () => {
    const baseNow = Date.parse("2026-11-28T10:10:00.000Z");
    const activeClaimAt = new Date(baseNow - 45_000).toISOString();
    const slowClaimAt = new Date(baseNow - DESIGN_PROGRESS_SLOW_MS - 5_000).toISOString();
    const stalledClaimAt = new Date(
      baseNow - DESIGN_PROGRESS_STALLED_MS - 60_000,
    ).toISOString();

    expect(formatElapsedDuration(72_000)).toBe("01:12");

    const active = computeDesignProgressHealth({
      status: "building",
      pages: [
        { ...makePage({ key: "layer-1", title: "Layer 1", route: "/" }), status: "drafted", claimedAt: null },
        { ...makePage({ key: "layer-2", title: "Layer 2", route: "/2" }), status: "planned", claimedAt: activeClaimAt },
      ],
      openCommentCount: 0,
      nowMs: baseNow,
      lastActivityMs: baseNow - 45_000,
    });
    expect(active.level).toBe("active");
    expect(active.activePageKey).toBe("layer-2");
    expect(active.canReleaseClaim).toBe(false);

    const slow = computeDesignProgressHealth({
      status: "building",
      pages: [
        { ...makePage({ key: "layer-2", title: "Layer 2", route: "/2" }), status: "planned", claimedAt: slowClaimAt },
      ],
      openCommentCount: 0,
      nowMs: baseNow,
      lastActivityMs: baseNow - DESIGN_PROGRESS_SLOW_MS - 5_000,
    });
    expect(slow.level).toBe("slow");
    expect(slow.canReleaseClaim).toBe(true);

    const stalled = computeDesignProgressHealth({
      status: "building",
      pages: [
        { ...makePage({ key: "layer-2", title: "Layer 2", route: "/2" }), status: "planned", claimedAt: stalledClaimAt },
      ],
      openCommentCount: 0,
      nowMs: baseNow,
      lastActivityMs: baseNow - DESIGN_PROGRESS_STALLED_MS - 60_000,
    });
    expect(stalled.level).toBe("stalled");
    expect(stalled.canReleaseClaim).toBe(true);
    expect(stalled.message).toContain("Layer 2");

    const idle = computeDesignProgressHealth({
      status: "building",
      pages: [
        { ...makePage({ key: "layer-1", title: "Layer 1", route: "/" }), status: "approved", claimedAt: null },
      ],
      openCommentCount: 0,
      nowMs: baseNow,
      lastActivityMs: baseNow - 600_000,
    });
    expect(idle.level).toBe("idle");
  });
});
