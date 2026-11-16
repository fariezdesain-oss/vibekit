import { getDb, getPool } from "@/db/client";
import { DEFAULT_STARTER_TEMPLATES } from "@/db/repositories/templates-repo";
import { templates } from "@/db/schema";

async function seedTemplates() {
  const db = getDb();
  for (const tpl of DEFAULT_STARTER_TEMPLATES) {
    await db
      .insert(templates)
      .values({
        slug: tpl.slug,
        name: tpl.name,
        description: tpl.description,
        stack: tpl.stack,
        repoUrl: tpl.repoUrl,
        isFree: tpl.isFree,
        version: tpl.version,
        sortOrder: tpl.sortOrder,
        active: true,
      })
      .onConflictDoUpdate({
        target: templates.slug,
        set: {
          name: tpl.name,
          description: tpl.description,
          stack: tpl.stack,
          repoUrl: tpl.repoUrl,
          isFree: tpl.isFree,
          version: tpl.version,
          sortOrder: tpl.sortOrder,
          active: true,
        },
      });
  }
  console.log(`Seeded ${DEFAULT_STARTER_TEMPLATES.length} starter templates.`);
}

seedTemplates()
  .catch((err) => {
    console.error("Failed to seed templates:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await getPool().end();
  });

