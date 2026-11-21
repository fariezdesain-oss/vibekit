import { describe, expect, it } from "vitest";
import type { DesignPageViewItem } from "@/components/design/PlanEditor";
import {
  buildDummyActionPreviewEntries,
  describeSemanticAreaLabel,
  resolveDummyTargetPage,
  vkActionMessageSchema,
  vkPanMessageSchema,
  vkSelectMessageSchema,
  vkWheelMessageSchema,
} from "@/design/inspector-helpers";
import { getFrameInspectorScript } from "@/design/inspector-script";

const SAMPLE_PAGES: DesignPageViewItem[] = [
  {
    id: "p1",
    key: "login-admin",
    title: "Masuk Admin Gudang",
    purpose: "Halaman autentikasi admin gudang",
    route: "/login",
    featureKeys: ["auth"],
    sections: ["header", "form"],
    states: ["loading", "error"],
    notes: null,
    position: 0,
    status: "drafted",
    html: null,
    version: 1,
    lint: null,
    openComments: 0,
  },
  {
    id: "p2",
    key: "katalog-stok",
    title: "Katalog Stok Barang",
    purpose: "Menampilkan daftar lengkap stok gudang",
    route: "/katalog",
    featureKeys: ["inventory"],
    sections: ["header", "table"],
    states: ["empty", "loading"],
    notes: null,
    position: 1,
    status: "drafted",
    html: null,
    version: 1,
    lint: null,
    openComments: 0,
  },
];

describe("DesignKit Stitch area inspector & dummy action helpers", () => {
  it("describes semantic areas in Indonesian for Stitch-style overlays", () => {
    expect(describeSemanticAreaLabel("header")).toBe("Area Header");
    expect(describeSemanticAreaLabel("nav")).toBe("Area Navigasi");
    expect(describeSemanticAreaLabel("form")).toBe("Area Form");
    expect(describeSemanticAreaLabel("footer")).toBe("Area Footer");
    expect(describeSemanticAreaLabel("button")).toBe("Tombol");
    expect(describeSemanticAreaLabel("div", "top-navbar sticky")).toBe(
      "Area Header",
    );
    expect(describeSemanticAreaLabel("div", "summary-card")).toBe("Area Kartu");
  });

  it("resolves dummy action destinations by explicit route, page key, or label fallback", () => {
    const byRoute = resolveDummyTargetPage(
      { target: "/katalog", label: "Masuk Sekarang", kind: "submit" },
      SAMPLE_PAGES,
    );
    expect(byRoute.targetPage?.key).toBe("katalog-stok");
    expect(byRoute.routeSummary).toContain("/katalog");

    const byLabel = resolveDummyTargetPage(
      { target: null, label: "Masuk ke Katalog Barang", kind: "submit" },
      SAMPLE_PAGES,
    );
    expect(byLabel.targetPage?.key).toBe("katalog-stok");

    const unmatched = resolveDummyTargetPage(
      { target: "/profil", label: "Edit Profil", kind: "link" },
      SAMPLE_PAGES,
    );
    expect(unmatched.targetPage).toBeNull();
    expect(unmatched.routeSummary).toContain("/profil");

    // Anti self-match: when only login-admin exists and button mentions "Masuk ...", do not bounce back to login-admin
    const noSelfMatch = resolveDummyTargetPage(
      { target: null, label: "Masuk ke Dashboard", kind: "submit" },
      [SAMPLE_PAGES[0]!],
      "login-admin",
    );
    expect(noSelfMatch.targetPage).toBeNull();

    // Synthesized non-form dummy preview entries
    const synthesized = buildDummyActionPreviewEntries({
      kind: "link",
      label: "Daftar Admin Baru",
      target: "/register",
      dummyData: [],
    });
    expect(synthesized.length).toBeGreaterThanOrEqual(2);
    expect(synthesized.some((e) => e.value === "/register")).toBe(true);
  });

  it("validates vk-select, vk-action, and vk-wheel postMessage payloads strictly", () => {
    expect(
      vkSelectMessageSchema.safeParse({
        type: "vk-select",
        vk_id: "v2",
        tag: "header",
        area_label: "Area Header",
        text: "StokGudang",
        rect: { x: 0, y: 0, width: 1200, height: 72 },
        ancestors: [
          {
            vk_id: "v2",
            tag: "header",
            area_label: "Area Header",
            text: "StokGudang",
            rect: { x: 0, y: 0, width: 1200, height: 72 },
          },
        ],
      }).success,
    ).toBe(true);

    expect(
      vkActionMessageSchema.safeParse({
        type: "vk-action",
        kind: "submit",
        label: "Masuk ke Katalog Barang",
        target: "/katalog",
        vk_id: "v9",
        tag: "button",
        rect: { x: 100, y: 300, width: 240, height: 42 },
        dummyData: [{ label: "Email Admin", value: "admin@contoh.id" }],
      }).success,
    ).toBe(true);

    expect(
      vkWheelMessageSchema.safeParse({
        type: "vk-wheel",
        deltaX: 0,
        deltaY: 100,
        deltaMode: 0,
        shiftKey: true,
        ctrlKey: false,
        metaKey: false,
        clientX: 400,
        clientY: 200,
      }).success,
    ).toBe(true);

    expect(
      vkPanMessageSchema.safeParse({
        type: "vk-pan-start",
        clientX: 120,
        clientY: 240,
        screenX: 420,
        screenY: 540,
      }).success,
    ).toBe(true);
    expect(
      vkPanMessageSchema.safeParse({
        type: "vk-pan-move",
        clientX: 180,
        clientY: 240,
        screenX: 480,
        screenY: 540,
      }).success,
    ).toBe(true);
    expect(vkPanMessageSchema.safeParse({ type: "vk-pan-end" }).success).toBe(
      true,
    );
  });

  it("embeds capture-phase submit/link blockers, drag-to-pan threshold, Stitch semantic area boundaries, and opt-in wheel forwarding in inspector script", () => {
    const script = getFrameInspectorScript();
    expect(script).toContain("addEventListener('submit'");
    expect(script).toContain("addEventListener('wheel'");
    expect(script).toContain("if (!forwardWheel) return;");
    expect(script).toContain("DRAG_PAN_THRESHOLD_PX");
    expect(script).toContain("type: 'vk-pan-start'");
    expect(script).toContain("type: 'vk-pan-move'");
    expect(script).toContain("type: 'vk-pan-end'");
    expect(script).toContain("type: 'vk-keydown'");
    expect(script).toContain("if (ev.source !== window.parent) return;");
    expect(script).toContain("screenX:");
    expect(script).toContain("isOversizedWrapper");
    expect(script).toContain("looksLikeTopHeaderBar");
    expect(script).toContain("type: 'vk-action'");
    expect(script).toContain("type: 'vk-wheel'");
    expect(script).toContain("type: 'vk-select'");
    expect(script).toContain("type: 'vk-frame-click'");
    expect(script).toContain("Area Header");
    expect(script).toContain("data-vk-target");
    expect(script).toContain("if (!form && actionKind !== 'submit') return [];");
    expect(script).toContain("if (t === 'file')");
    // Ensures JS syntax is valid by compiling with Function constructor
    expect(() => new Function(script)).not.toThrow();
  });
});
