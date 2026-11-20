import { existsSync } from "node:fs";
import { getDb } from "@/db/client";
import { designFoundations } from "@/db/schema";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";

if (!process.env.DATABASE_URL) {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  if (existsSync(".env")) process.loadEnvFile(".env");
}

async function main() {
  const db = getDb();
  for (const foundation of DEFAULT_DESIGN_FOUNDATIONS) {
    await db
      .insert(designFoundations)
      .values({
        slug: foundation.slug,
        name: foundation.name,
        description: foundation.description,
        platform: foundation.platform,
        tokens: foundation.tokens,
        rulesMd: foundation.rulesMd,
        sortOrder: foundation.sortOrder,
        active: foundation.active,
      })
      .onConflictDoUpdate({
        target: designFoundations.slug,
        set: {
          name: foundation.name,
          description: foundation.description,
          platform: foundation.platform,
          tokens: foundation.tokens,
          rulesMd: foundation.rulesMd,
          sortOrder: foundation.sortOrder,
          active: foundation.active,
        },
      });
  }
  console.log(
    `[seed-foundations] Seeded ${DEFAULT_DESIGN_FOUNDATIONS.length} DesignKit foundations.`,
  );
  process.exit(0);
}

main().catch((err) => {
  console.error("[seed-foundations] Failed:", err);
  process.exit(1);
});

