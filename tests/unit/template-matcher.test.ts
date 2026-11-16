import { describe, expect, it } from "vitest";
import {
  filterAndSortTemplates,
  getPlatformLabel,
  getStorageLabel,
  isTemplateCompatibleWithCriteria,
  type StorageMode,
  type TargetPlatform,
  type TemplateStorageSupport,
} from "@/core/templates";

interface MockTemplate {
  slug: string;
  sortOrder: number;
  stack: {
    platforms?: TargetPlatform[];
    storage?: TemplateStorageSupport;
  };
}

const SAMPLE_CATALOG: MockTemplate[] = [
  {
    slug: "nextjs-fullstack",
    sortOrder: 1,
    stack: { platforms: ["web"], storage: "non_local" },
  },
  {
    slug: "vite-pwa-indexeddb",
    sortOrder: 2,
    stack: { platforms: ["web"], storage: "local" },
  },
  {
    slug: "tauri-react-sqlite",
    sortOrder: 3,
    stack: { platforms: ["desktop"], storage: "local" },
  },
  {
    slug: "electron-react-sqlite",
    sortOrder: 4,
    stack: { platforms: ["desktop"], storage: "local" },
  },
  {
    slug: "tauri-hono-postgres",
    sortOrder: 5,
    stack: { platforms: ["desktop"], storage: "non_local" },
  },
  {
    slug: "expo-sqlite",
    sortOrder: 6,
    stack: { platforms: ["mobile"], storage: "local" },
  },
  {
    slug: "expo-mobile",
    sortOrder: 7,
    stack: { platforms: ["mobile"], storage: "non_local" },
  },
  {
    slug: "monorepo-desktop-mobile-pg",
    sortOrder: 8,
    stack: { platforms: ["desktop", "mobile"], storage: "non_local" },
  },
  {
    slug: "monorepo-all-platforms-sync",
    sortOrder: 9,
    stack: { platforms: ["web", "desktop", "mobile"], storage: "both" },
  },
];

describe("Template matching domain rules", () => {
  it("returns all templates un-filtered when no platform or storage is selected", () => {
    const result = filterAndSortTemplates(SAMPLE_CATALOG, {
      platforms: [],
      storageMode: null,
    });

    expect(result.isFiltered).toBe(false);
    expect(result.recommended.map((t) => t.slug)).toEqual(
      SAMPLE_CATALOG.map((t) => t.slug),
    );
    expect(result.perPlatform).toEqual([]);
    expect(result.others).toEqual([]);
  });

  it("matches Desktop + Lokal to desktop SQLite templates first, then universal local+sync", () => {
    const result = filterAndSortTemplates(SAMPLE_CATALOG, {
      platforms: ["desktop"],
      storageMode: "local",
    });

    expect(result.isFiltered).toBe(true);
    expect(result.recommended.map((t) => t.slug)).toEqual([
      "tauri-react-sqlite",
      "electron-react-sqlite",
      "monorepo-all-platforms-sync",
    ]);
    expect(result.perPlatform).toEqual([]);
    expect(result.others.some((t) => t.slug === "nextjs-fullstack")).toBe(true);
  });

  it("matches Mix (Desktop + Mobile) + Non-Lokal with monorepo mix first and separate platform templates in perPlatform", () => {
    const result = filterAndSortTemplates(SAMPLE_CATALOG, {
      platforms: ["desktop", "mobile"],
      storageMode: "non_local",
    });

    expect(result.isFiltered).toBe(true);
    expect(result.recommended.map((t) => t.slug)).toEqual([
      "monorepo-desktop-mobile-pg",
      "monorepo-all-platforms-sync",
    ]);
    expect(result.perPlatform.map((t) => t.slug)).toEqual([
      "tauri-hono-postgres",
      "expo-mobile",
    ]);
    expect(result.others.some((t) => t.slug === "tauri-react-sqlite")).toBe(true);
  });

  it("matches Mix (Desktop + Mobile) + Lokal with universal sync in recommended and local Desktop/Mobile starters in perPlatform", () => {
    const result = filterAndSortTemplates(SAMPLE_CATALOG, {
      platforms: ["desktop", "mobile"],
      storageMode: "local",
    });

    expect(result.recommended.map((t) => t.slug)).toEqual([
      "monorepo-all-platforms-sync",
    ]);
    expect(result.perPlatform.map((t) => t.slug)).toEqual([
      "tauri-react-sqlite",
      "electron-react-sqlite",
      "expo-sqlite",
    ]);
  });

  it("filters solely by storageMode when platforms array is empty", () => {
    const result = filterAndSortTemplates(SAMPLE_CATALOG, {
      platforms: [],
      storageMode: "local" satisfies StorageMode,
    });

    expect(result.isFiltered).toBe(true);
    expect(result.recommended.map((t) => t.slug)).toEqual([
      "vite-pwa-indexeddb",
      "tauri-react-sqlite",
      "electron-react-sqlite",
      "expo-sqlite",
      "monorepo-all-platforms-sync",
    ]);
  });

  it("checks compatibility of a selected template against updated user criteria", () => {
    const tauriSqlite = SAMPLE_CATALOG.find(
      (t) => t.slug === "tauri-react-sqlite",
    )!;
    expect(
      isTemplateCompatibleWithCriteria(tauriSqlite, {
        platforms: ["desktop"],
        storageMode: "local",
      }),
    ).toBe(true);
    expect(
      isTemplateCompatibleWithCriteria(tauriSqlite, {
        platforms: ["web"],
        storageMode: "local",
      }),
    ).toBe(false);
    expect(
      isTemplateCompatibleWithCriteria(tauriSqlite, {
        platforms: ["desktop"],
        storageMode: "non_local",
      }),
    ).toBe(false);
  });

  it("formats platform and storage labels cleanly in Indonesian and English", () => {
    expect(getPlatformLabel("web", "id")).toBe("Website");
    expect(getPlatformLabel("desktop", "id")).toBe("Desktop App");
    expect(getPlatformLabel("mobile", "id")).toBe("Mobile");
    expect(getStorageLabel("local", "id")).toBe("Lokal");
    expect(getStorageLabel("non_local", "id")).toBe("Non-Lokal");
    expect(getStorageLabel("both", "en")).toBe("Local & Cloud");
  });
});
