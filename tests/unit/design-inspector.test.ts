import vm from "node:vm";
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

  it("handles vk-highlight-target on Document/Element and survives <form> DOM clobbering", () => {
    const script = getFrameInspectorScript();

    class FakeElement {
      _tagName = "DIV";
      get tagName() {
        return this._tagName;
      }
      set tagName(val: string) {
        this._tagName = val;
      }
      attrs: Record<string, string> = {};
      style: { cssText: string; display: string; left: string; top: string; width: string; height: string } = {
        cssText: "",
        display: "none",
        left: "0px",
        top: "0px",
        width: "0px",
        height: "0px",
      };
      classList = {
        contains: () => false,
        add: () => {},
        remove: () => {},
      };
      parentElement: FakeElement | null = null;
      children: FakeElement[] = [];
      textContent = "Tombol Simpan";
      getBoundingClientRect() {
        return { left: 12, top: 24, width: 140, height: 40 };
      }
      getAttribute(name: string) {
        return this.attrs[name] ?? null;
      }
      setAttribute(name: string, val: string) {
        this.attrs[name] = val;
      }
      removeAttribute(name: string) {
        delete this.attrs[name];
      }
      querySelector(): FakeElement | null {
        if (!(this instanceof FakeElement)) {
          throw new TypeError("Illegal invocation");
        }
        return targetBtn;
      }
      querySelectorAll(): FakeElement[] {
        if (!(this instanceof FakeElement)) {
          throw new TypeError("Illegal invocation");
        }
        return [];
      }
      closest() {
        return this;
      }
    }

    const targetBtn = new FakeElement();
    targetBtn.tagName = "BUTTON";
    targetBtn.attrs["data-vk-id"] = "v42";

    const docEl = new FakeElement();
    docEl.tagName = "HTML";
    (docEl as unknown as { appendChild: (c: FakeElement) => void }).appendChild = () => {};

    const bodyEl = new FakeElement();
    bodyEl.tagName = "BODY";

    // Simulate a form whose named inputs clobber tagName, getAttribute, querySelector, querySelectorAll
    const clobberedForm = new FakeElement();
    clobberedForm.tagName = "FORM";
    clobberedForm.attrs["data-vk-id"] = "v99";
    Object.defineProperty(clobberedForm, "tagName", { value: { name: "tagName" }, configurable: true });
    Object.defineProperty(clobberedForm, "getAttribute", { value: { name: "getAttribute" }, configurable: true });
    Object.defineProperty(clobberedForm, "querySelector", { value: { name: "querySelector" }, configurable: true });
    Object.defineProperty(clobberedForm, "querySelectorAll", { value: { name: "querySelectorAll" }, configurable: true });

    let messageListener: ((ev: { source: unknown; data: unknown }) => void) | null = null;
    let submitListener: ((ev: { target: unknown; preventDefault: () => void; stopPropagation: () => void }) => void) | null = null;
    const posted: unknown[] = [];
    const parentWin = {
      postMessage(msg: unknown) {
        posted.push(msg);
      },
    };
    const fakeDocument = {
      documentElement: docEl,
      body: bodyEl,
      querySelector(sel: string) {
        return sel.includes("v42") ? targetBtn : null;
      },
      querySelectorAll() {
        return [];
      },
      createElement(tag: string) {
        const el = new FakeElement();
        el.tagName = tag.toUpperCase();
        return el;
      },
      addEventListener(type: string, cb: (ev: never) => void) {
        if (type === "submit") submitListener = cb as typeof submitListener;
      },
    };

    const sandbox = {
      Element: FakeElement,
      Document: function FakeDoc() {},
      setTimeout,
      clearTimeout,
      window: {
        parent: parentWin,
        innerWidth: 1200,
        innerHeight: 800,
        addEventListener(type: string, cb: (ev: never) => void) {
          if (type === "message") messageListener = cb as typeof messageListener;
        },
      },
      document: fakeDocument,
    };

    vm.runInNewContext(script, sandbox);
    expect(messageListener).not.toBeNull();
    expect(submitListener).not.toBeNull();

    // Highlight target must NOT silently fail due to Element.prototype.querySelector.call(document)
    messageListener!({
      source: parentWin,
      data: { type: "vk-highlight-target", vk_id: "v42" },
    });
    // selectedBox is the 3rd created div; verify at least one overlay or no crash and check script uses documentElement or Document.prototype
    expect(script).not.toContain("querySel(document,");

    // Submitting a clobbered <form> must NOT throw TypeError
    expect(() =>
      submitListener!({
        target: clobberedForm,
        preventDefault: () => {},
        stopPropagation: () => {},
      }),
    ).not.toThrow();
    expect(posted.some((m) => (m as { type?: string }).type === "vk-action")).toBe(true);
  });
});
