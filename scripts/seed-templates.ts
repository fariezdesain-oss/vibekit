import fs from "node:fs";
import path from "node:path";
import { getDb, getPool } from "@/db/client";
import { DEFAULT_STARTER_TEMPLATES } from "@/db/repositories/templates-repo";
import { templates } from "@/db/schema";

function loadLocalEnvFiles() {
  if (process.env.DATABASE_URL) return;
  for (const fileName of [".env.local", ".env"]) {
    const filePath = path.resolve(process.cwd(), fileName);
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
    if (process.env.DATABASE_URL) break;
  }
}

loadLocalEnvFiles();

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
    try {
      await getPool().end();
    } catch {
      // ignore if pool was never created (e.g. missing DATABASE_URL)
    }
  });

