import { asc } from "drizzle-orm";
import { getDb, type AppDatabase, type DbTransaction } from "@/db/client";
import { designFoundations } from "@/db/schema";
import {
  DEFAULT_DESIGN_FOUNDATIONS,
  type DesignFoundationSeed,
} from "@/design/foundations/catalog";

const SEED_BY_SLUG = new Map<string, DesignFoundationSeed>(
  DEFAULT_DESIGN_FOUNDATIONS.map((f) => [f.slug, f]),
);

export async function listActiveDesignFoundations(
  db?: AppDatabase | DbTransaction,
): Promise<DesignFoundationSeed[]> {
  const isExternalTx = db !== undefined;
  const conn = db ?? getDb();
  try {
    const dbRows = await conn
      .select()
      .from(designFoundations)
      .orderBy(asc(designFoundations.sortOrder));

    const bySlug = new Map<string, DesignFoundationSeed>(
      DEFAULT_DESIGN_FOUNDATIONS.map((f) => [f.slug, f]),
    );
    for (const row of dbRows) {
      if (!row.active) {
        bySlug.delete(row.slug);
        continue;
      }
      const seed = SEED_BY_SLUG.get(row.slug);
      bySlug.set(row.slug, {
        slug: row.slug,
        name: row.name,
        description: row.description,
        category: seed?.category ?? "classic",
        fontDisplayName: seed?.fontDisplayName ?? "Inter",
        swatches: seed?.swatches ?? [
          row.tokens.color.bg,
          row.tokens.color.primary,
          row.tokens.color.accent,
          row.tokens.color.text,
        ],
        platform: row.platform as DesignFoundationSeed["platform"],
        tokens: row.tokens,
        rulesMd: row.rulesMd,
        sortOrder: seed?.sortOrder ?? row.sortOrder,
        active: row.active,
      });
    }
    return [...bySlug.values()].sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (err) {
    const isPgError =
      typeof err === "object" &&
      err !== null &&
      ("code" in err || "severity" in err || "sqlState" in err);
    if (isExternalTx && isPgError) {
      throw err;
    }
    return DEFAULT_DESIGN_FOUNDATIONS;
  }
}

export async function resolveDesignFoundationBySlug(
  slug: string,
  db: AppDatabase | DbTransaction = getDb(),
): Promise<DesignFoundationSeed | null> {
  const all = await listActiveDesignFoundations(db);
  return all.find((f) => f.slug === slug) ?? null;
}

export async function ensureFoundationRowInDb(
  slug: string,
  db: AppDatabase | DbTransaction = getDb(),
): Promise<boolean> {
  const seed = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === slug);
  if (!seed) return false;

  await db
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
