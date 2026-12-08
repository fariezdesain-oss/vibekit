import { asc, eq } from "drizzle-orm";
import type { TargetPlatform, TemplateStorageSupport } from "@/core/templates";
import { getDb } from "@/db/client";
import { templates, type TemplateStack } from "@/db/schema";

export interface StarterTemplateItem {
  slug: string;
  name: string;
  description: string;
  stack: TemplateStack;
  repoUrl: string;
  isFree: boolean;
  version: string;
  sortOrder: number;
}

export const DEFAULT_STARTER_TEMPLATES: StarterTemplateItem[] = [
  {
    slug: "nextjs-fullstack",
    name: "Starter Next.js",
    description:
      "Template aplikasi web fullstack modern dengan Next.js App Router, PostgreSQL, dan Docker.",
    stack: {
      frontend: "Next.js",
      backend: "Node.js",
      database: "PostgreSQL",
      deployment: "Docker",
      platforms: ["web"],
      storage: "non_local",
      items: ["Next.js", "Node.js", "PostgreSQL", "Docker"],
    },
    repoUrl: "https://github.com/vercel/next.js",
    isFree: true,
    version: "0.1.0",
    sortOrder: 1,
  },
  {
    slug: "expo-mobile",
    name: "Starter Mobile",
    description:
      "Starter aplikasi HP (Android & iOS) siap dikembangkan AI dengan Expo, Express API, dan PostgreSQL.",
    stack: {
      frontend: "Expo (React Native)",
      backend: "Express",
      database: "PostgreSQL",
      deployment: "EAS / Docker",
      platforms: ["mobile"],
      storage: "non_local",
      items: ["Expo (React Native)", "Express", "PostgreSQL"],
    },
    repoUrl: "https://github.com/expo/expo",
    isFree: true,
    version: "0.1.0",
    sortOrder: 2,
  },
  {
    slug: "monorepo-express-tanstack",
    name: "Starter Monorepo Web",
    description:
      "Template monorepo TanStack Start + Express API + PostgreSQL untuk aplikasi web dengan backend terpisah.",
    stack: {
      frontend: "TanStack Start",
      backend: "Express",
      database: "PostgreSQL",
      deployment: "Docker",
      platforms: ["web"],
      storage: "non_local",
      items: ["TanStack Start", "Express", "PostgreSQL"],
    },
    repoUrl: "https://github.com/TanStack/router",
    isFree: true,
    version: "0.1.0",
    sortOrder: 3,
  },
  {
    slug: "tauri-react-sqlite",
    name: "Tauri + React + SQLite",
    description:
      "Aplikasi desktop ringan berbasis Rust (Tauri 2) dan React dengan database SQLite lokal offline-first.",
    stack: {
      frontend: "React + Vite",
      backend: "Tauri 2 (Rust)",
      database: "SQLite (tauri-plugin-sql)",
      deployment: "Windows / macOS / Linux Installer",
      platforms: ["desktop"],
      storage: "local",
      items: ["Tauri 2", "Rust", "React", "SQLite"],
    },
    repoUrl: "https://github.com/tauri-apps/tauri",
    isFree: true,
    version: "0.1.0",
    sortOrder: 4,
  },
  {
    slug: "electron-react-sqlite",
    name: "Electron + React + SQLite",
    description:
      "Aplikasi desktop berbasis Electron + TypeScript dengan better-sqlite3 lokal dan akses penuh API Node.js.",
    stack: {
      frontend: "React + Vite",
      backend: "Electron Main (Node.js)",
      database: "SQLite (better-sqlite3)",
      deployment: "Electron Builder",
      platforms: ["desktop"],
      storage: "local",
      items: ["Electron", "React", "TypeScript", "SQLite"],
    },
    repoUrl: "https://github.com/electron/electron-quick-start",
    isFree: true,
    version: "0.1.0",
    sortOrder: 5,
  },
  {
    slug: "flutter-desktop-sqlite",
    name: "Flutter Desktop + SQLite",
    description:
      "Aplikasi desktop native lintas OS dengan UI Flutter dan penyimpanan lokal terstruktur memakai Drift (SQLite).",
    stack: {
      frontend: "Flutter Desktop",
      backend: "Dart Local Engine",
      database: "SQLite (Drift)",
      deployment: "Native Desktop Binary",
      platforms: ["desktop"],
      storage: "local",
      items: ["Flutter", "Dart", "Drift", "SQLite"],
    },
    repoUrl: "https://github.com/flutter/samples",
    isFree: true,
    version: "0.1.0",
    sortOrder: 6,
  },
  {
    slug: "tauri-hono-postgres",
    name: "Tauri + Hono + PostgreSQL",
    description:
      "Aplikasi desktop Tauri 2 terhubung ke API Hono dan PostgreSQL cloud untuk kebutuhan multi-cabang.",
    stack: {
      frontend: "Tauri 2 + React",
      backend: "Hono API",
      database: "PostgreSQL",
      deployment: "Desktop Installer + Docker API",
      platforms: ["desktop"],
      storage: "non_local",
      items: ["Tauri 2", "React", "Hono", "PostgreSQL"],
    },
    repoUrl: "https://github.com/honojs/hono",
    isFree: true,
    version: "0.1.0",
    sortOrder: 7,
  },
  {
    slug: "electron-supabase",
    name: "Electron + React + Supabase",
    description:
      "Aplikasi desktop Electron dengan sinkronisasi real-time, autentikasi, dan database PostgreSQL dari Supabase.",
    stack: {
      frontend: "Electron + React",
      backend: "Supabase Edge / REST",
      database: "Supabase (PostgreSQL)",
      deployment: "Electron Builder + Supabase",
      platforms: ["desktop"],
      storage: "non_local",
      items: ["Electron", "React", "Supabase", "PostgreSQL"],
    },
    repoUrl: "https://github.com/supabase/supabase",
    isFree: true,
    version: "0.1.0",
    sortOrder: 8,
  },
  {
    slug: "vite-pwa-indexeddb",
    name: "React PWA + IndexedDB",
    description:
      "Aplikasi web offline-first di browser menggunakan Vite, React, dan Dexie.js (IndexedDB) tanpa server database.",
    stack: {
      frontend: "React + Vite PWA",
      backend: "Client-side Service Worker",
      database: "IndexedDB (Dexie.js)",
      deployment: "Static / Vercel / Netlify",
      platforms: ["web"],
      storage: "local",
      items: ["React", "Vite PWA", "Dexie.js", "IndexedDB"],
    },
    repoUrl: "https://github.com/vite-pwa/vite-plugin-pwa",
    isFree: true,
    version: "0.1.0",
    sortOrder: 9,
  },
  {
    slug: "nextjs-local-sqlite",
    name: "Next.js + SQLite Lokal",
    description:
      "Aplikasi web Next.js self-hosted dengan Drizzle ORM dan file database SQLite/LibSQL langsung di server lokal.",
    stack: {
      frontend: "Next.js",
      backend: "Next.js Route Handlers",
      database: "SQLite / LibSQL",
      deployment: "Single Node / Docker Volume",
      platforms: ["web"],
      storage: "local",
      items: ["Next.js", "Drizzle ORM", "SQLite", "LibSQL"],
    },
    repoUrl: "https://github.com/tursodatabase/libsql-client-ts",
    isFree: true,
    version: "0.1.0",
    sortOrder: 10,
  },
  {
    slug: "astro-hono-postgres",
    name: "Astro + Hono + PostgreSQL",
    description:
      "Website cepat dengan Astro SSR + island interaktif, dipadukan API Hono dan database PostgreSQL.",
    stack: {
      frontend: "Astro",
      backend: "Hono API",
      database: "PostgreSQL",
      deployment: "Docker / Node",
      platforms: ["web"],
      storage: "non_local",
      items: ["Astro", "Hono", "PostgreSQL"],
    },
    repoUrl: "https://github.com/withastro/astro",
    isFree: true,
    version: "0.1.0",
    sortOrder: 11,
  },
  {
    slug: "expo-sqlite",
    name: "Expo + SQLite Lokal",
    description:
      "Aplikasi mobile Android & iOS offline-first berbasis Expo (React Native) dan Expo SQLite langsung di perangkat.",
    stack: {
      frontend: "Expo (React Native)",
      backend: "Local Storage Engine",
      database: "Expo SQLite",
      deployment: "EAS Build (APK / IPA)",
      platforms: ["mobile"],
      storage: "local",
      items: ["Expo (React Native)", "Expo SQLite", "TypeScript"],
    },
    repoUrl: "https://github.com/expo/examples",
    isFree: true,
    version: "0.1.0",
    sortOrder: 12,
  },
  {
    slug: "flutter-mobile-sqlite",
    name: "Flutter Mobile + SQLite",
    description:
      "Aplikasi mobile Android & iOS dengan Flutter dan Drift (SQLite) untuk performa cepat tanpa koneksi internet.",
    stack: {
      frontend: "Flutter (Android & iOS)",
      backend: "Dart Local Engine",
      database: "SQLite (Drift)",
      deployment: "Play Store / App Store",
      platforms: ["mobile"],
      storage: "local",
      items: ["Flutter", "Dart", "Drift", "SQLite"],
    },
    repoUrl: "https://github.com/simolus3/drift",
    isFree: true,
    version: "0.1.0",
    sortOrder: 13,
  },
  {
    slug: "expo-supabase",
    name: "Expo + Supabase",
    description:
      "Aplikasi mobile Expo dengan autentikasi bawaan, real-time sync, dan database PostgreSQL cloud dari Supabase.",
    stack: {
      frontend: "Expo (React Native)",
      backend: "Supabase BaaS",
      database: "Supabase (PostgreSQL)",
      deployment: "EAS Build + Supabase",
      platforms: ["mobile"],
      storage: "non_local",
      items: ["Expo (React Native)", "Supabase", "PostgreSQL"],
    },
    repoUrl: "https://github.com/supabase/supabase",
    isFree: true,
    version: "0.1.0",
    sortOrder: 14,
  },
  {
    slug: "monorepo-web-mobile-pg",
    name: "Monorepo Web + Mobile",
    description:
      "Satu repositori terpadu untuk aplikasi Website (Next.js) dan Mobile (Expo) dengan shared API dan PostgreSQL.",
    stack: {
      frontend: "Next.js + Expo",
      backend: "Hono / Express API",
      database: "PostgreSQL",
      deployment: "Vercel + EAS + Docker",
      platforms: ["web", "mobile"],
      storage: "non_local",
      items: ["Next.js", "Expo", "Hono", "PostgreSQL"],
    },
    repoUrl: "https://github.com/vercel/turborepo",
    isFree: true,
    version: "0.1.0",
    sortOrder: 15,
  },
  {
    slug: "monorepo-desktop-mobile-pg",
    name: "Monorepo Desktop + Mobile",
    description:
      "Kombinasi aplikasi Desktop (Tauri) dan Mobile (Expo) yang berbagi tipe data, API Hono, dan PostgreSQL terpusat.",
    stack: {
      frontend: "Tauri 2 + Expo",
      backend: "Hono API",
      database: "PostgreSQL",
      deployment: "Desktop + EAS + Docker",
      platforms: ["desktop", "mobile"],
      storage: "non_local",
      items: ["Tauri 2", "Expo", "Hono", "PostgreSQL"],
    },
    repoUrl: "https://github.com/vercel/turborepo",
    isFree: true,
    version: "0.1.0",
    sortOrder: 16,
  },
  {
    slug: "monorepo-web-desktop-pg",
    name: "Monorepo Web + Desktop",
    description:
      "Aplikasi Website (Next.js) sekaligus Desktop (Tauri) dengan komponen UI bersama, API terpusat, dan PostgreSQL.",
    stack: {
      frontend: "Next.js + Tauri 2",
      backend: "Node.js / Hono API",
      database: "PostgreSQL",
      deployment: "Vercel + Desktop Installer",
      platforms: ["web", "desktop"],
      storage: "non_local",
      items: ["Next.js", "Tauri 2", "Hono", "PostgreSQL"],
    },
    repoUrl: "https://github.com/vercel/turborepo",
    isFree: true,
    version: "0.1.0",
    sortOrder: 17,
  },
  {
    slug: "monorepo-all-platforms-sync",
    name: "Universal Multi-Platform Sync",
    description:
      "Arsitektur Turborepo untuk Web, Desktop (Tauri), dan Mobile (Expo) dengan SQLite lokal plus opsi sinkronisasi cloud.",
    stack: {
      frontend: "Next.js + Tauri + Expo",
      backend: "Hono Sync API",
      database: "SQLite / LibSQL + Cloud Sync",
      deployment: "Web + Desktop + Mobile",
      platforms: ["web", "desktop", "mobile"],
      storage: "both",
      items: ["Turborepo", "Next.js", "Tauri", "Expo", "SQLite / LibSQL"],
    },
    repoUrl: "https://github.com/vercel/turborepo",
    isFree: true,
    version: "0.1.0",
    sortOrder: 18,
  },
];

const DEFAULT_TEMPLATE_MAP = new Map(
  DEFAULT_STARTER_TEMPLATES.map((tpl) => [tpl.slug, tpl]),
);

function enrichTemplateItem(row: StarterTemplateItem): StarterTemplateItem {
  const fallback = DEFAULT_TEMPLATE_MAP.get(row.slug);
  const platforms: TargetPlatform[] =
    row.stack.platforms && row.stack.platforms.length > 0
      ? row.stack.platforms
      : (fallback?.stack.platforms ?? ["web"]);
  const storage: TemplateStorageSupport =
    row.stack.storage ?? fallback?.stack.storage ?? "non_local";

  return {
    ...row,
    stack: {
      ...row.stack,
      platforms,
      storage,
    },
  };
}

export async function listActiveTemplates(): Promise<StarterTemplateItem[]> {
  try {
    const rows = await getDb()
      .select({
        slug: templates.slug,
        name: templates.name,
        description: templates.description,
        stack: templates.stack,
        repoUrl: templates.repoUrl,
        isFree: templates.isFree,
        version: templates.version,
        sortOrder: templates.sortOrder,
        active: templates.active,
      })
      .from(templates)
      .orderBy(asc(templates.sortOrder));

    if (rows.length === 0) {
      return DEFAULT_STARTER_TEMPLATES;
    }

    const mergedMap = new Map<string, StarterTemplateItem>();
    const inactiveSlugs = new Set<string>();
    for (const row of rows) {
      if (row.active) {
        mergedMap.set(row.slug, enrichTemplateItem(row));
      } else {
        inactiveSlugs.add(row.slug);
      }
    }
    for (const def of DEFAULT_STARTER_TEMPLATES) {
      if (!mergedMap.has(def.slug) && !inactiveSlugs.has(def.slug)) {
        mergedMap.set(def.slug, def);
      }
    }
    return [...mergedMap.values()].sort((a, b) => a.sortOrder - b.sortOrder);
  } catch {
    return DEFAULT_STARTER_TEMPLATES;
  }
}

export async function getTemplateBySlug(
  slug: string,
): Promise<StarterTemplateItem | null> {
  try {
    const [row] = await getDb()
      .select({
        slug: templates.slug,
        name: templates.name,
        description: templates.description,
        stack: templates.stack,
        repoUrl: templates.repoUrl,
        isFree: templates.isFree,
        version: templates.version,
        sortOrder: templates.sortOrder,
        active: templates.active,
      })
      .from(templates)
      .where(eq(templates.slug, slug))
      .limit(1);

    if (row) {
      return row.active ? enrichTemplateItem(row) : null;
    }
  } catch {
    // Fallback to static defaults when DB is unavailable
  }
  return DEFAULT_TEMPLATE_MAP.get(slug) ?? null;
}

export interface McpTemplateDetail {
  slug: string;
  name: string;
  stack: TemplateStack;
  repo_url: string;
}

export async function resolveTemplateDetail(
  templateSlug: string | null | undefined,
): Promise<McpTemplateDetail | null> {
  if (!templateSlug) {
    return null;
  }
  const tpl = await getTemplateBySlug(templateSlug);
  if (!tpl) {
    return null;
  }
  return {
    slug: tpl.slug,
    name: tpl.name,
    stack: tpl.stack,
    repo_url: tpl.repoUrl,
  };
}
