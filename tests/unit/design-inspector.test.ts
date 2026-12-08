import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";
import type { DesignPageViewItem } from "@/components/design/PlanEditor";
import {
  applyElementSelection,
  buildDummyActionPreviewEntries,
  describeSemanticAreaLabel,
  MAX_MULTI_SELECT_AREAS,
  removeSelectedAreaByVkId,
  replaceActiveElementScope,
  resolveDummyTargetPage,
  vkActionMessageSchema,
  vkPanMessageSchema,
  vkSelectMessageSchema,
  vkWheelMessageSchema,
  type PendingAreaTargets,
  type SelectedElementPayload,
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
  it("describes semantic areas in Indonesian including granular font, SVG icon, badge, and table scopes", () => {
    expect(describeSemanticAreaLabel("header")).toBe("Area Header");
    expect(describeSemanticAreaLabel("nav")).toBe("Area Navigasi");
    expect(describeSemanticAreaLabel("form")).toBe("Area Form");
    expect(describeSemanticAreaLabel("footer")).toBe("Area Footer");
    expect(describeSemanticAreaLabel("button")).toBe("Tombol");
    expect(describeSemanticAreaLabel("div", "top-navbar sticky")).toBe(
      "Area Header",
    );
    expect(describeSemanticAreaLabel("div", "summary-card")).toBe("Area Kartu");
    expect(describeSemanticAreaLabel("h1")).toBe("Area Font: Judul (H1)");
    expect(describeSemanticAreaLabel("p")).toBe("Area Font: Paragraf");
    expect(describeSemanticAreaLabel("label")).toBe("Area Font: Label");
    expect(describeSemanticAreaLabel("svg")).toBe("Area Ikon SVG");
    expect(describeSemanticAreaLabel("span", "vk-badge status-ready")).toBe(
      "Area Badge / Status",
    );
    expect(describeSemanticAreaLabel("th")).toBe("Area Kolom Tabel");
  });

  it("resolves dummy action destinations by explicit route (including query/hash), page key, or label fallback", () => {
    const byRoute = resolveDummyTargetPage(
      { target: "/katalog", label: "Masuk Sekarang", kind: "submit" },
      SAMPLE_PAGES,
    );
    expect(byRoute.targetPage?.key).toBe("katalog-stok");
    expect(byRoute.routeSummary).toContain("/katalog");

    const byRouteWithQuery = resolveDummyTargetPage(
      { target: "/katalog?tab=aktif#tabel", label: "Buka Katalog", kind: "link" },
      SAMPLE_PAGES,
    );
    expect(byRouteWithQuery.targetPage?.key).toBe("katalog-stok");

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
    expect(script).toContain("ev.data.type === 'vk-pan-reset'");
    expect(script).toContain("ev.data.type === 'vk-preview-pattern'");
    expect(script).toContain("type: 'vk-keydown'");
    expect(script).toContain("type: 'vk-keyup'");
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

  it("resolves granular SVG icon and font leaf targets separately in commentMode and opens #modal-* via <button> triggers", () => {
    const script = getFrameInspectorScript();
    expect(script).toContain("FONT_LEAF_TAGS");
    expect(script).toContain("SVG_INNER_TAGS");
    expect(script).toContain("findClosestSvgWithVkId");
    expect(script).toContain("prototypeMode");

    class DomNode {
      _tagName: string;
      attrs: Record<string, string> = {};
      parentElement: DomNode | null = null;
      children: DomNode[] = [];
      textContent = "";
      style: Record<string, string> = {};
      classList = {
        tokens: new Set<string>(),
        contains: (c: string) => this.classList.tokens.has(c),
        add: (c: string) => { this.classList.tokens.add(c); },
        remove: (c: string) => { this.classList.tokens.delete(c); },
      };
      constructor(tag: string) {
        this._tagName = tag.toUpperCase();
      }
      get tagName() {
        return this._tagName;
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
      getBoundingClientRect() {
        return { left: 20, top: 40, width: 120, height: 32 };
      }
      querySelector(): DomNode | null {
        return null;
      }
      querySelectorAll(): DomNode[] {
        return [];
      }
      closest(sel: string): DomNode | null {
        const parts = sel.split(",").map((s) => s.trim().toLowerCase());
        const walkUp = (node: DomNode | null): DomNode | null => {
          let ptr = node;
          while (ptr) {
            const tn = ptr._tagName.toLowerCase();
            for (const part of parts) {
              if (part === tn) return ptr;
              if (part.startsWith(".") && ptr.classList.contains(part.slice(1))) return ptr;
            }
            ptr = ptr.parentElement;
          }
          return null;
        };
        return walkUp(this);
      }
    }

    const docEl = new DomNode("html");
    (docEl as unknown as { appendChild: (c: DomNode) => void }).appendChild = () => {};
    const bodyEl = new DomNode("body");

    const cardEl = new DomNode("section");
    cardEl.attrs["data-vk-id"] = "v10";

    const headingEl = new DomNode("h1");
    headingEl.attrs["data-vk-id"] = "v11";
    headingEl.textContent = "Data Siswa";
    headingEl.parentElement = cardEl;

    const btnEl = new DomNode("button");
    btnEl.attrs["data-vk-id"] = "v12";
    btnEl.attrs["data-vk-target"] = "#modal-tambah-siswa";
    btnEl.textContent = "Tambah Siswa";
    btnEl.parentElement = cardEl;

    const svgEl = new DomNode("svg");
    svgEl.attrs["data-vk-id"] = "v13";
    svgEl.parentElement = btnEl;

    const pathEl = new DomNode("path");
    pathEl.attrs["data-vk-id"] = "v14";
    pathEl.parentElement = svgEl;

    const modalEl = new DomNode("div");
    modalEl.attrs["id"] = "modal-tambah-siswa";
    modalEl.classList.add("vk-modal");

    let msgHandler: ((ev: { source: unknown; data: unknown }) => void) | null = null;
    let clickHandler: ((ev: { target: unknown; preventDefault: () => void; stopPropagation: () => void }) => void) | null = null;
    const posted: Array<Record<string, unknown>> = [];
    const parentWin = { postMessage: (msg: Record<string, unknown>) => posted.push(msg) };

    const sandbox = {
      Element: DomNode,
      Document: function FakeDoc() {},
      setTimeout,
      clearTimeout,
      window: {
        parent: parentWin,
        innerWidth: 1200,
        innerHeight: 800,
        addEventListener: (type: string, cb: never) => {
          if (type === "message") msgHandler = cb;
        },
      },
      document: {
        documentElement: docEl,
        body: bodyEl,
        getElementById: (id: string) => (id === "modal-tambah-siswa" ? modalEl : null),
        querySelector: () => null,
        querySelectorAll: () => [],
        createElement: (tag: string) => new DomNode(tag),
        addEventListener: (type: string, cb: never) => {
          if (type === "click") clickHandler = cb;
        },
      },
    };

    vm.runInNewContext(script, sandbox);

    // Enable commentMode & click inside <path> -> selects SVG icon (v13) with ancestors including Button (v12) and Section (v10)
    msgHandler!({ source: parentWin, data: { type: "vk-set-mode", enabled: true, forwardWheel: true } });
    clickHandler!({ target: pathEl, preventDefault: () => {}, stopPropagation: () => {} });
    const svgSelect = posted.find((p) => p.type === "vk-select" && p.vk_id === "v13");
    expect(svgSelect).toBeDefined();
    expect(svgSelect?.area_label).toBe("Area Ikon SVG");
    expect((svgSelect?.ancestors as Array<{ vk_id: string }>).map((a) => a.vk_id)).toEqual(["v13", "v12", "v10"]);

    // Click inside <h1> -> selects Area Font: Judul (H1) instead of climbing to section
    clickHandler!({ target: headingEl, preventDefault: () => {}, stopPropagation: () => {} });
    const h1Select = posted.find((p) => p.type === "vk-select" && p.vk_id === "v11");
    expect(h1Select?.area_label).toBe("Area Font: Judul (H1)");

    // Switch to prototypeMode & click <button data-vk-target="#modal-tambah-siswa"> -> opens modal
    msgHandler!({ source: parentWin, data: { type: "vk-set-mode", enabled: false, prototypeMode: true, forwardWheel: true } });
    clickHandler!({ target: btnEl, preventDefault: () => {}, stopPropagation: () => {} });
    expect(modalEl.attrs["data-open"]).toBe("true");
  });

  it("supports Ctrl/Cmd+Click multi-select, mobile 450ms long-press, touchmove cancel, and vk-highlight-targets in inspector script", () => {
    vi.useFakeTimers();
    try {
      const script = getFrameInspectorScript();

      class DomNode {
        _tagName: string;
        attrs: Record<string, string> = {};
        parentElement: DomNode | null = null;
        children: DomNode[] = [];
        textContent = "";
        style: Record<string, string> = {};
        classList = {
          tokens: new Set<string>(),
          contains: (c: string) => this.classList.tokens.has(c),
          add: (c: string) => {
            this.classList.tokens.add(c);
          },
          remove: (c: string) => {
            this.classList.tokens.delete(c);
          },
        };
        constructor(tag: string) {
          this._tagName = tag.toUpperCase();
        }
        get tagName() {
          return this._tagName;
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
        getBoundingClientRect() {
          return { left: 10, top: 20, width: 120, height: 36 };
        }
        querySelector(sel: string): DomNode | null {
          if (sel.includes('"v1"')) return h1El;
          if (sel.includes('"v2"')) return btnEl;
          return null;
        }
        querySelectorAll(): DomNode[] {
          return [];
        }
        closest() {
          return null;
        }
      }

      const createdDivs: DomNode[] = [];
      const docEl = new DomNode("html");
      (docEl as unknown as { appendChild: (c: DomNode) => void }).appendChild =
        () => {};
      const bodyEl = new DomNode("body");

      const h1El = new DomNode("h1");
      h1El.attrs["data-vk-id"] = "v1";
      h1El.textContent = "Judul";

      const btnEl = new DomNode("button");
      btnEl.attrs["data-vk-id"] = "v2";
      btnEl.textContent = "Simpan";

      const docListeners: Record<string, Array<(ev: unknown) => void>> = {};
      const winListeners: Record<string, Array<(ev: unknown) => void>> = {};
      const posted: Array<Record<string, unknown>> = [];
      const vibrateMock = vi.fn();

      const parentWin = {
        postMessage: (msg: Record<string, unknown>) => posted.push(msg),
      };

      const sandbox = {
        Element: DomNode,
        Document: function FakeDoc() {},
        setTimeout,
        clearTimeout,
        navigator: { vibrate: vibrateMock },
        window: {
          parent: parentWin,
          innerWidth: 1200,
          innerHeight: 800,
          addEventListener: (type: string, cb: (ev: unknown) => void) => {
            winListeners[type] = winListeners[type] ?? [];
            winListeners[type].push(cb);
          },
        },
        document: {
          documentElement: docEl,
          body: bodyEl,
          querySelector: (sel: string) => {
            if (sel.includes('"v1"')) return h1El;
            if (sel.includes('"v2"')) return btnEl;
            return null;
          },
          querySelectorAll: () => [],
          createElement: (tag: string) => {
            const node = new DomNode(tag);
            createdDivs.push(node);
            return node;
          },
          addEventListener: (type: string, cb: (ev: unknown) => void) => {
            docListeners[type] = docListeners[type] ?? [];
            docListeners[type].push(cb);
          },
        },
      };

      vm.runInNewContext(script, sandbox);

      const emitMsg = (data: unknown) => {
        for (const fn of winListeners.message ?? []) {
          fn({ source: parentWin, data });
        }
      };
      const emitDoc = (type: string, ev: unknown) => {
        for (const fn of docListeners[type] ?? []) {
          fn(ev);
        }
      };

      emitMsg({ type: "vk-set-mode", enabled: true, forwardWheel: true });
      expect(bodyEl.style.userSelect).toBe("none");

      // Desktop Ctrl+Click emits multi: true
      emitDoc("click", {
        target: h1El,
        ctrlKey: true,
        metaKey: false,
        preventDefault: () => {},
        stopPropagation: () => {},
      });
      const ctrlSelect = posted.find(
        (p) => p.type === "vk-select" && p.vk_id === "v1",
      );
      expect(ctrlSelect?.multi).toBe(true);

      // Mobile touchstart + 450ms long press emits multi: true and vibrates
      emitDoc("touchstart", {
        touches: [{ clientX: 50, clientY: 60 }],
        target: btnEl,
      });
      vi.advanceTimersByTime(460);
      const longPressSelect = posted.find(
        (p) => p.type === "vk-select" && p.vk_id === "v2",
      );
      expect(longPressSelect?.multi).toBe(true);
      expect(vibrateMock).toHaveBeenCalledWith(18);

      // Following touchend suppresses synthetic click so multi-selection stays intact
      const endPrevent = vi.fn();
      emitDoc("touchend", {
        preventDefault: endPrevent,
        stopPropagation: () => {},
      });
      expect(endPrevent).toHaveBeenCalled();

      // Touch move > 10px cancels long press (e.g. panning on mobile)
      const countBeforePan = posted.length;
      emitDoc("touchstart", {
        touches: [{ clientX: 50, clientY: 60 }],
        target: h1El,
      });
      emitDoc("touchmove", {
        touches: [{ clientX: 70, clientY: 60 }],
      });
      vi.advanceTimersByTime(500);
      expect(posted.length).toBe(countBeforePan);

      // Highlighting multiple targets creates numbered overlay pairs without error
      expect(() =>
        emitMsg({ type: "vk-highlight-targets", vk_ids: ["v1", "v2"] }),
      ).not.toThrow();
      expect(
        createdDivs.some((d) => (d.textContent ?? "").startsWith("#1 ")),
      ).toBe(true);
      expect(
        createdDivs.some((d) => (d.textContent ?? "").startsWith("#2 ")),
      ).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("manages multi-area selection state (single replace, Ctrl/long-press toggle, max 10 cap, page switch, scope replace)", () => {
    const makeEl = (vk_id: string, area_label = "Area"): SelectedElementPayload => ({
      type: "vk-select",
      vk_id,
      tag: "button",
      area_label,
      text: vk_id,
      rect: { x: 0, y: 0, width: 100, height: 32 },
    });

    // Single select replaces existing
    let state: PendingAreaTargets | null = applyElementSelection(
      null,
      "home",
      makeEl("v1"),
    ).next;
    expect(state?.elements.map((e) => e.vk_id)).toEqual(["v1"]);

    // Multi-select adds second and third areas
    state = applyElementSelection(
      state,
      "home",
      { ...makeEl("v2"), multi: true },
    ).next;
    state = applyElementSelection(
      state,
      "home",
      { ...makeEl("v3"), multi: true },
    ).next;
    expect(state?.elements.map((e) => e.vk_id)).toEqual(["v1", "v2", "v3"]);
    expect(state?.activeIndex).toBe(2);

    // Multi-select on already selected vk_id toggles it off
    state = applyElementSelection(
      state,
      "home",
      { ...makeEl("v2"), multi: true },
    ).next;
    expect(state?.elements.map((e) => e.vk_id)).toEqual(["v1", "v3"]);

    // Scope replacement updates active item and deduplicates
    state = replaceActiveElementScope(state, makeEl("v1", "Area Header"));
    expect(state?.elements.map((e) => e.vk_id)).toEqual(["v1"]);

    // Single removal clears state when empty
    expect(removeSelectedAreaByVkId(state, "v1")).toBeNull();

    // Multi-select on different page resets selection to the new page
    const otherPage = applyElementSelection(
      state,
      "settings",
      { ...makeEl("v9"), multi: true },
    );
    expect(otherPage.next?.pageKey).toBe("settings");
    expect(otherPage.next?.elements.map((e) => e.vk_id)).toEqual(["v9"]);

    // Enforce MAX_MULTI_SELECT_AREAS cap
    let full: PendingAreaTargets | null = null;
    for (let i = 1; i <= MAX_MULTI_SELECT_AREAS; i += 1) {
      full = applyElementSelection(full, "home", {
        ...makeEl(`v${i}`),
        multi: i > 1,
      }).next;
    }
    const overCap = applyElementSelection(full, "home", {
      ...makeEl("v99"),
      multi: true,
    });
    expect(overCap.limitReached).toBe(true);
    expect(overCap.next?.elements.length).toBe(MAX_MULTI_SELECT_AREAS);
  });

  it("bypasses capture-phase click/submit interception for Open Sandbox and interactive plugin controls when not in commentMode", () => {
    const script = getFrameInspectorScript();

    class MockNode {
      _tagName: string;
      attrs: Record<string, string> = {};
      parentElement: MockNode | null = null;
      children: MockNode[] = [];
      textContent = "";
      style: Record<string, string> = {};
      classList = {
        tokens: new Set<string>(),
        contains: (c: string) => this.classList.tokens.has(c),
        add: (c: string) => {
          this.classList.tokens.add(c);
        },
        remove: (c: string) => {
          this.classList.tokens.delete(c);
        },
      };
      constructor(tag: string) {
        this._tagName = tag.toUpperCase();
      }
      get tagName() {
        return this._tagName;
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
      getBoundingClientRect() {
        return { left: 10, top: 20, width: 120, height: 36 };
      }
      querySelector() {
        return null;
      }
      querySelectorAll() {
        return [];
      }
      closest(selector: string): MockNode | null {
        const parts = selector.split(",").map((s) => s.trim());
        const findMatch = (start: MockNode | null): MockNode | null => {
          let cur = start;
          while (cur) {
            for (const part of parts) {
              if (part === "button" && cur._tagName === "BUTTON") return cur;
              const attrMatch = /^\[([a-z0-9-]+)\]$/i.exec(part);
              if (attrMatch && cur.attrs[attrMatch[1]!] !== undefined) {
                return cur;
              }
              if (part === '[data-vk-chart] button' && cur._tagName === "BUTTON") {
                let anc = cur.parentElement;
                while (anc) {
                  if (anc.attrs["data-vk-chart"] !== undefined) return cur;
                  anc = anc.parentElement;
                }
              }
            }
            cur = cur.parentElement;
          }
          return null;
        };
        return findMatch(this);
      }
    }

    function setupHarness(sandboxMode?: string) {
      const docEl = new MockNode("html");
      (docEl as unknown as { appendChild: (c: MockNode) => void }).appendChild = () => {};
      const bodyEl = new MockNode("body");
      if (sandboxMode) {
        bodyEl.attrs["data-vk-sandbox-mode"] = sandboxMode;
      }
      const docListeners: Record<string, Array<(ev: unknown) => void>> = {};
      const winListeners: Record<string, Array<(ev: unknown) => void>> = {};
      const posted: Array<Record<string, unknown>> = [];
      const parentWin = {
        postMessage: (msg: Record<string, unknown>) => posted.push(msg),
      };

      vm.runInNewContext(script, {
        Element: MockNode,
        Document: function FakeDoc() {},
        setTimeout,
        clearTimeout,
        window: {
          parent: parentWin,
          innerWidth: 1200,
          innerHeight: 800,
          addEventListener: (type: string, cb: (ev: unknown) => void) => {
            winListeners[type] = winListeners[type] ?? [];
            winListeners[type].push(cb);
          },
        },
        document: {
          documentElement: docEl,
          body: bodyEl,
          getElementById: () => null,
          querySelector: () => null,
          querySelectorAll: () => [],
          createElement: (tag: string) => new MockNode(tag),
          addEventListener: (type: string, cb: (ev: unknown) => void) => {
            docListeners[type] = docListeners[type] ?? [];
            docListeners[type].push(cb);
          },
        },
      });

      return {
        bodyEl,
        posted,
        emitMsg: (data: unknown) => {
          for (const fn of winListeners.message ?? []) {
            fn({ source: parentWin, data });
          }
        },
        emitDoc: (type: string, ev: unknown) => {
          for (const fn of docListeners[type] ?? []) {
            fn(ev);
          }
        },
      };
    }

    // 1. Standard mode: plugin controls bypass click interception when !commentMode
    const std = setupHarness();
    const carouselNextBtn = new MockNode("button");
    carouselNextBtn.attrs["data-vk-carousel-next"] = "";
    carouselNextBtn.attrs["data-vk-id"] = "v10";

    const chartRoot = new MockNode("div");
    chartRoot.attrs["data-vk-chart"] = "";
    const chartLegendBtn = new MockNode("button");
    chartLegendBtn.parentElement = chartRoot;
    chartLegendBtn.attrs["data-vk-id"] = "v11";

    for (const target of [carouselNextBtn, chartLegendBtn]) {
      const preventDefault = vi.fn();
      const stopPropagation = vi.fn();
      std.emitDoc("click", { target, preventDefault, stopPropagation });
      expect(preventDefault).not.toHaveBeenCalled();
      expect(stopPropagation).not.toHaveBeenCalled();
    }

    // Regular non-plugin button still triggers dummy action
    const regularBtn = new MockNode("button");
    regularBtn.attrs["data-vk-id"] = "v12";
    const regPrevent = vi.fn();
    const regStop = vi.fn();
    std.emitDoc("click", {
      target: regularBtn,
      preventDefault: regPrevent,
      stopPropagation: regStop,
    });
    expect(regPrevent).toHaveBeenCalled();
    expect(regStop).toHaveBeenCalled();
    expect(std.posted.some((m) => m.type === "vk-action")).toBe(true);

    // When commentMode=true, plugin controls ARE intercepted for commenting
    std.emitMsg({ type: "vk-set-mode", enabled: true });
    const cPrevent = vi.fn();
    const cStop = vi.fn();
    std.emitDoc("click", {
      target: carouselNextBtn,
      preventDefault: cPrevent,
      stopPropagation: cStop,
    });
    expect(cPrevent).toHaveBeenCalled();
    expect(cStop).toHaveBeenCalled();
    expect(std.posted.some((m) => m.type === "vk-select" && m.vk_id === "v10")).toBe(true);

    // 2. Open Sandbox mode: click & submit pass through to React when !commentMode
    const sb = setupHarness("open_sandbox");
    const sbBtn = new MockNode("button");
    sbBtn.attrs["data-vk-id"] = "sb1";
    const sbForm = new MockNode("form");
    sbForm.attrs["data-vk-id"] = "sb2";

    const sbClickPrevent = vi.fn();
    const sbClickStop = vi.fn();
    sb.emitDoc("click", {
      target: sbBtn,
      preventDefault: sbClickPrevent,
      stopPropagation: sbClickStop,
    });
    expect(sbClickPrevent).not.toHaveBeenCalled();
    expect(sbClickStop).not.toHaveBeenCalled();

    const sbSubmitPrevent = vi.fn();
    const sbSubmitStop = vi.fn();
    sb.emitDoc("submit", {
      target: sbForm,
      preventDefault: sbSubmitPrevent,
      stopPropagation: sbSubmitStop,
    });
    expect(sbSubmitPrevent).not.toHaveBeenCalled();
    expect(sbSubmitStop).not.toHaveBeenCalled();

    // When commentMode=true in Open Sandbox, click IS intercepted for commenting
    sb.emitMsg({ type: "vk-set-mode", enabled: true });
    const sbCommentPrevent = vi.fn();
    const sbCommentStop = vi.fn();
    sb.emitDoc("click", {
      target: sbBtn,
      preventDefault: sbCommentPrevent,
      stopPropagation: sbCommentStop,
    });
    expect(sbCommentPrevent).toHaveBeenCalled();
    expect(sbCommentStop).toHaveBeenCalled();
    expect(sb.posted.some((m) => m.type === "vk-select" && m.vk_id === "sb1")).toBe(true);
  });
});
