import { describe, expect, it } from "vitest";
import {
  buildPendingIdeaSuggestions,
  detectIdeaSuggestions,
} from "@/core/idea-suggestions";
import { computeProjectMetadataBackfill } from "@/core/templates";
import { DEFAULT_STARTER_TEMPLATES } from "@/db/repositories/templates-repo";

describe("detectIdeaSuggestions", () => {
  it("returns empty suggestions for very short input", () => {
    expect(detectIdeaSuggestions("web", DEFAULT_STARTER_TEMPLATES)).toEqual({
      platforms: [],
      storageMode: null,
      templateSlugs: [],
    });
  });

  it("detects web platform and non_local storage from Indonesian and English phrasing", () => {
    const res = detectIdeaSuggestions(
      "Aku mau bikin aplikasi kasir berbasis website dengan database postgresql cloud",
      DEFAULT_STARTER_TEMPLATES,
    );
    expect(res.platforms).toEqual(["web"]);
    expect(res.storageMode).toBe("non_local");
    // Generic "postgresql" without framework should not force a single web starter
    expect(res.templateSlugs).toEqual([]);
  });

  it("handles 'non-lokal' without falsely triggering 'local' storage", () => {
    const res = detectIdeaSuggestions(
      "Sistem absensi karyawan berbasis website dan non-lokal",
      DEFAULT_STARTER_TEMPLATES,
    );
    expect(res.platforms).toEqual(["web"]);
    expect(res.storageMode).toBe("non_local");
  });

  it("supports multi-platform hints and offline/local storage phrases", () => {
    const offlineWeb = detectIdeaSuggestions(
      "Catatan keuangan harian website yang bisa jalan tanpa internet pakai indexeddb",
      DEFAULT_STARTER_TEMPLATES,
    );
    expect(offlineWeb.platforms).toEqual(["web"]);
    expect(offlineWeb.storageMode).toBe("local");
    expect(offlineWeb.templateSlugs).toContain("vite-pwa-indexeddb");

    const flutterDesktop = detectIdeaSuggestions(
      "Aplikasi klinik menggunakan Flutter Desktop dengan SQLite",
      DEFAULT_STARTER_TEMPLATES,
    );
    expect(flutterDesktop.platforms).toEqual(["desktop"]);
    expect(flutterDesktop.storageMode).toBe("local");
    expect(flutterDesktop.templateSlugs[0]).toBe("flutter-desktop-sqlite");
  });

  it("respects negations for platforms, storage, and templates", () => {
    const res = detectIdeaSuggestions(
      "Aplikasi inventory website, bukan mobile app dan jangan desktop. Tanpa database lokal, gunakan PostgreSQL cloud.",
      DEFAULT_STARTER_TEMPLATES,
    );
    expect(res.platforms).toEqual(["web"]);
    expect(res.storageMode).toBe("non_local");

    const contrastRes = detectIdeaSuggestions(
      "Aplikasi kasir jangan pakai Electron tapi pakai Tauri",
      DEFAULT_STARTER_TEMPLATES,
    );
    expect(contrastRes.platforms).toEqual(["desktop"]);
    expect(contrastRes.templateSlugs).not.toContain("electron-react-sqlite");
    expect(contrastRes.templateSlugs).not.toContain("electron-supabase");
    expect(contrastRes.templateSlugs.some((slug) => slug.startsWith("tauri-"))).toBe(
      true,
    );
  });

  it("returns null storageMode when both local and cloud signals coexist positively", () => {
    const res = detectIdeaSuggestions(
      "Aplikasi kasir web yang mendukung mode offline dan sinkronisasi cloud",
      DEFAULT_STARTER_TEMPLATES,
    );
    expect(res.platforms).toEqual(["web"]);
    expect(res.storageMode).toBeNull();
  });

  it("filters template suggestions by current and detected compatibility criteria", () => {
    const mobileSupabase = detectIdeaSuggestions(
      "Aplikasi belanja mobile Android pakai Supabase",
      DEFAULT_STARTER_TEMPLATES,
    );
    expect(mobileSupabase.platforms).toEqual(["mobile"]);
    expect(mobileSupabase.storageMode).toBe("non_local");
    expect(mobileSupabase.templateSlugs).toEqual(["expo-supabase"]);
  });

  it("handles very long idea strings above 20000 characters quickly", () => {
    const longIdea =
      "Aplikasi absensi siswa berbasis website dengan Supabase. " +
      "Detail modul tambahan sangat panjang. ".repeat(650);
    expect(longIdea.length).toBeGreaterThan(20_000);
    const res = detectIdeaSuggestions(longIdea, DEFAULT_STARTER_TEMPLATES);
    expect(res.platforms).toEqual(["web"]);
    expect(res.storageMode).toBe("non_local");
  });
});

describe("buildPendingIdeaSuggestions", () => {
  it("excludes already selected items and dismissed suggestion keys", () => {
    const actions = buildPendingIdeaSuggestions({
      idea: "Aplikasi toko online website pakai Next.js dan PostgreSQL non-lokal",
      templates: DEFAULT_STARTER_TEMPLATES,
      selectedPlatforms: ["web"],
      selectedStorageMode: null,
      selectedTemplateSlug: null,
      dismissedKeys: new Set(["storage:non_local"]),
      language: "id",
    });

    expect(actions.some((a) => a.kind === "platform")).toBe(false);
    expect(actions.some((a) => a.kind === "storage")).toBe(false);
    expect(actions).toEqual([
      {
        key: "template:nextjs-fullstack",
        kind: "template",
        value: "nextjs-fullstack",
        label: "Starter Next.js",
        templateName: "Starter Next.js",
      },
    ]);
  });
});

describe("computeProjectMetadataBackfill", () => {
  it("fills empty project metadata without overwriting explicit user selections", () => {
    const fillEmpty = computeProjectMetadataBackfill(
      { platforms: [], storageMode: null, templateSlug: null },
      {
        platforms: ["mobile", "web"],
        storageMode: "non_local",
        templateSlug: "monorepo-web-mobile-pg",
      },
    );
    expect(fillEmpty.patch).toEqual({
      platforms: ["web", "mobile"],
      storageMode: "non_local",
      templateSlug: "monorepo-web-mobile-pg",
    });
    expect(fillEmpty.filledFields).toEqual([
      "platforms",
      "storage_mode",
      "template_slug",
    ]);

    const keepExisting = computeProjectMetadataBackfill(
      {
        platforms: ["desktop"],
        storageMode: "local",
        templateSlug: "tauri-react-sqlite",
      },
      {
        platforms: ["web"],
        storageMode: "non_local",
        templateSlug: "nextjs-fullstack",
      },
    );
    expect(keepExisting.patch).toEqual({});
    expect(keepExisting.filledFields).toEqual([]);
  });
});
