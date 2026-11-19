import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { designFoundations } from "@/db/schema";
import {
  DEFAULT_DESIGN_FOUNDATIONS,
  type DesignFoundationSeed,
} from "@/design/foundations/catalog";

export async function listActiveDesignFoundations(): Promise<
  DesignFoundationSeed[]
> {
  try {
    const dbRows = await getDb()
      .select()
      .from(designFoundations)
      .where(eq(designFoundations.active, true))
      .orderBy(asc(designFoundations.sortOrder));

    const bySlug = new Map<string, DesignFoundationSeed>(
      DEFAULT_DESIGN_FOUNDATIONS.map((f) => [f.slug, f]),
    );
    for (const row of dbRows) {
      bySlug.set(row.slug, {
        slug: row.slug,
        name: row.name,
        description: row.description,
        platform: row.platform as DesignFoundationSeed["platform"],
        tokens: row.tokens,
        rulesMd: row.rulesMd,
        sortOrder: row.sortOrder,
        active: row.active,
      });
    }
    return [...bySlug.values()].sort((a, b) => a.sortOrder - b.sortOrder);
  } catch {
    return DEFAULT_DESIGN_FOUNDATIONS;
  }
}

export async function resolveDesignFoundationBySlug(
  slug: string,
): Promise<DesignFoundationSeed | null> {
  const all = await listActiveDesignFoundations();
  return all.find((f) => f.slug === slug) ?? null;
}

export async function ensureFoundationRowInDb(slug: string): Promise<boolean> {
  const seed = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === slug);
  if (!seed) return false;

  await getDb()
    .insert(designFoundations)
    .values({
      slug: seed.slug,
      name: seed.name,
      description: seed.description,
      platform: seed.platform,
      tokens: seed.tokens,
      rulesMd: seed.rulesMd,
      sortOrder: seed.sortOrder,
      active: seed.active,
    })
    .onConflictDoNothing({ target: designFoundations.slug });

  return true;
}

