import { describe, expect, it, vi } from "vitest";
import {
  buildMediaAssetDataUriMap,
  resolveVkAssetUrisInHtml,
} from "@/core/design-media";
import { slugifyFeatureKey } from "@/core/structure-validator";
import { compareKanbanTaskOrder } from "@/core/task-picker";
import {
  buildOpenSandboxImportMap,
  renderOpenSandboxFrameHtml,
  validateAndCompileOpenSandboxCode,
} from "@/design/sandbox/open-sandbox";
import { resolveDesignTokens } from "@/design/tokens";
import {
  clearMobileNavMemory,
  EMPTY_NAV_MEMORY,
  getMobileNavMemorySnapshot,
  MOBILE_NAV_STORAGE_KEY,
  recordMobileNavVisit,
  subscribeMobileNavMemory,
} from "@/lib/mobile-nav-memory";
import {
  designSandboxDepsSchema,
  reopenDesignSchema,
} from "@/lib/schemas/design";
import { dashboardBulkDeleteTasksSchema } from "@/lib/schemas/task";

describe("Audit Wave 7 stabilization regressions", () => {
  it("resolves vk-asset:// URIs with optional extensions case-insensitively and preserves base64", () => {
    const modelBase64 = "Z2xURgIAAAB0ZXN0==";
    const assets = [
      {
        slug: "hero-model",
        mimeType: "model/gltf-binary" as const,
        dataBase64: modelBase64,
      },
      {
        slug: "hero-photo",
        mimeType: "image/png" as const,
        dataBase64: "iVBORw0KGgo=",
      },
    ];

    const withModels = buildMediaAssetDataUriMap(assets);
    expect(withModels["hero-model"]).toBe(
      `data:model/gltf-binary;base64,${modelBase64}`,
    );
    expect(withModels["hero-photo"]).toBe("data:image/png;base64,iVBORw0KGgo=");

    const withoutModels = buildMediaAssetDataUriMap(assets, {
      includeModels: false,
    });
    expect(withoutModels["hero-model"]).toBeUndefined();
    expect(withoutModels["hero-photo"]).toBe(
      "data:image/png;base64,iVBORw0KGgo=",
    );

    const html =
      '<div data-model="vk-asset://Hero-Model.glb" data-plain="vk-asset://hero-model" data-img="vk-asset://hero-photo.png"></div>';
    const resolved = resolveVkAssetUrisInHtml(html, withModels);
    expect(resolved).toContain(
      `data-model="data:model/gltf-binary;base64,${modelBase64}"`,
    );
    expect(resolved).toContain(
      `data-plain="data:model/gltf-binary;base64,${modelBase64}"`,
    );
    expect(resolved).toContain('data-img="data:image/png;base64,iVBORw0KGgo="');
  });

  it("sorts task keys numerically so T-200 comes before T-1000", () => {
    const sorted = [
      { key: "T-1000", phase: 1, priority: "medium" as const, position: 0 },
      { key: "T-200", phase: 1, priority: "medium" as const, position: 0 },
      { key: "T-099", phase: 1, priority: "medium" as const, position: 0 },
    ].sort(compareKanbanTaskOrder);

    expect(sorted.map((t) => t.key)).toEqual(["T-099", "T-200", "T-1000"]);
  });

  it("enforces aligned Wave 7 schema limits for reopenDesignSchema and bulk delete", () => {
    const eightyPages = Array.from({ length: 80 }, (_, i) => `page-${i + 1}`);
    const eightyOnePages = [...eightyPages, "page-81"];

    expect(reopenDesignSchema.safeParse({ page_keys: eightyPages }).success).toBe(
      true,
    );
    expect(
      reopenDesignSchema.safeParse({ page_keys: eightyOnePages }).success,
    ).toBe(false);

    const thousandKeys = Array.from(
      { length: 1_000 },
      (_, i) => `T-${String(i + 1).padStart(3, "0")}`,
    );
    const thousandOneKeys = [...thousandKeys, "T-1001"];

    expect(
      dashboardBulkDeleteTasksSchema.safeParse({ keys: thousandKeys }).success,
    ).toBe(true);
    expect(
      dashboardBulkDeleteTasksSchema.safeParse({ keys: thousandOneKeys })
        .success,
    ).toBe(false);
  });

  it("rejects unsafe npm package names and floating versions in designSandboxDepsSchema", () => {
    expect(
      designSandboxDepsSchema.safeParse({ three: "0.170.0" }).success,
    ).toBe(true);
    expect(
      designSandboxDepsSchema.safeParse({ three: "latest" }).success,
    ).toBe(false);
    expect(designSandboxDepsSchema.safeParse({ three: "*" }).success).toBe(
      false,
    );
    expect(
      designSandboxDepsSchema.safeParse({ three: "0.170..0" }).success,
    ).toBe(false);
    expect(
      designSandboxDepsSchema.safeParse({ constructor: "1.0.0" }).success,
    ).toBe(false);
    expect(
      designSandboxDepsSchema.safeParse({ "../evil": "1.0.0" }).success,
    ).toBe(false);

    const protoObj = Object.create(null) as Record<string, string>;
    protoObj["__proto__"] = "1.0.0";
    const protoParsed = designSandboxDepsSchema.safeParse(protoObj);
    expect(
      !protoParsed.success || !Object.hasOwn(protoParsed.data, "__proto__"),
    ).toBe(true);
    expect(
      designSandboxDepsSchema.safeParse({ prototype: "1.0.0" }).success,
    ).toBe(false);
  });

  it("pins three version in ?deps= for @react-three/* packages", () => {
    const map = buildOpenSandboxImportMap({
      three: "0.170.0",
      "@react-three/fiber": "9.0.0",
    });

    expect(map.imports["@react-three/fiber"]).toContain(",three@0.170.0");
    expect(map.imports["three/addons/"]).toBe(
      "https://esm.sh/three@0.170.0/examples/jsm/",
    );
  });

  it("ignores commented external URLs while blocking live untrusted URLs in Open Sandbox", () => {
    const withCommentedUrl = `
      // fetch("https://example.com/api")
      /* import("https://evil.example.com/mod.js") */
      export default function Demo() {
        return <main><h1>Wave 7 Sandbox</h1></main>;
      }
    `;
    const compiled = validateAndCompileOpenSandboxCode(withCommentedUrl);
    expect(compiled.ok).toBe(true);

    const withLiveUrl = `
      export default function Demo() {
        void fetch("https://example.com/api");
        return <main><h1>Blocked</h1></main>;
      }
    `;
    const blocked = validateAndCompileOpenSandboxCode(withLiveUrl);
    expect(blocked.ok).toBe(false);

    const afterRegexLiteral = `
      export default function Demo() {
        const re = /https?:\\/\\//; void fetch("https://evil.example.com");
        return <main data-re={String(re)}><h1>Blocked</h1></main>;
      }
    `;
    const blockedAfterRegex =
      validateAndCompileOpenSandboxCode(afterRegexLiteral);
    expect(blockedAfterRegex.ok).toBe(false);
    if (!blockedAfterRegex.ok) {
      expect(blockedAfterRegex.message).toContain("URL eksternal");
    }

    const inlineCommentDefault = `export /* main */ default () => <main><h1>Inline</h1></main>;`;
    const inlineCompiled =
      validateAndCompileOpenSandboxCode(inlineCommentDefault);
    expect(inlineCompiled.ok).toBe(true);
    if (inlineCompiled.ok) {
      const rendered = renderOpenSandboxFrameHtml({
        compiledJs: inlineCompiled.compiledJs,
        tokens: resolveDesignTokens(null, null, "custom"),
        platform: "web",
      });
      expect(rendered.html).toContain("const __VK_SANDBOX_APP__ =");
      expect(rendered.html).not.toContain("export /* main */ default");
    }
  });

  it("never leaves a trailing hyphen when slugifyFeatureKey slices at 60 characters", () => {
    const raw = `${"a".repeat(59)} bbbbb`;
    const slug = slugifyFeatureKey(raw);
    expect(slug.length).toBeLessThanOrEqual(60);
    expect(slug.endsWith("-")).toBe(false);
    expect(slug).toBe("a".repeat(59));
  });

  it("clears mobile nav memory cache, localStorage entry, and notifies subscribers", () => {
    const storage = new Map<string, string>();
    const fakeWindow = {
      localStorage: {
        getItem: (k: string) => storage.get(k) ?? null,
        setItem: (k: string, v: string) => {
          storage.set(k, v);
        },
        removeItem: (k: string) => {
          storage.delete(k);
        },
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    const originalWindow = (globalThis as { window?: unknown }).window;
    Object.defineProperty(globalThis, "window", {
      value: fakeWindow,
      configurable: true,
      writable: true,
    });

    const listener = vi.fn();
    const unsubscribe = subscribeMobileNavMemory(listener);
    try {
      recordMobileNavVisit("/app/p/proj-123/tasks", "");
      expect(getMobileNavMemorySnapshot().lastProjectId).toBe("proj-123");
      expect(storage.has(MOBILE_NAV_STORAGE_KEY)).toBe(true);

      listener.mockClear();
      clearMobileNavMemory();

      expect(getMobileNavMemorySnapshot()).toEqual(EMPTY_NAV_MEMORY);
      expect(storage.has(MOBILE_NAV_STORAGE_KEY)).toBe(false);
      expect(listener).toHaveBeenCalledTimes(1);
    } finally {
      unsubscribe();
      Object.defineProperty(globalThis, "window", {
        value: originalWindow,
        configurable: true,
        writable: true,
      });
    }
  });
});
