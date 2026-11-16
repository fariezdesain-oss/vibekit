import { asc, eq } from "drizzle-orm";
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
      items: ["Expo (React Native)", "Express", "PostgreSQL"],
    },
    repoUrl: "https://github.com/expo/expo",
    isFree: true,
    version: "0.1.0",
    sortOrder: 2,
  },
  {
    slug: "monorepo-express-tanstack",
    name: "Starter Monorepo",
    description:
      "Template monorepo TanStack Start + Express API + PostgreSQL untuk aplikasi web yang terpisah.",
    stack: {
      frontend: "TanStack Start",
      backend: "Express",
      database: "PostgreSQL",
      deployment: "Docker",
      items: ["TanStack Start", "Express", "PostgreSQL"],
    },
    repoUrl: "https://github.com/TanStack/router",
    isFree: true,
    version: "0.1.0",
    sortOrder: 3,
  },
];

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
      })
      .from(templates)
      .where(eq(templates.active, true))
      .orderBy(asc(templates.sortOrder));

    return rows.length > 0 ? rows : DEFAULT_STARTER_TEMPLATES;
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
      })
      .from(templates)
      .where(eq(templates.slug, slug))
      .limit(1);

    if (row) return row;
  } catch {
    // Fallback to static defaults when DB is unavailable
  }
  return DEFAULT_STARTER_TEMPLATES.find((t) => t.slug === slug) ?? null;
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

