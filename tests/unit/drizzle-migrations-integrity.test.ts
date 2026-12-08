import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

interface DrizzleJournalEntry {
  idx: number;
  version: string;
  when: number;
  tag: string;
  breakpoints: boolean;
}

interface DrizzleJournal {
  version: string;
  dialect: string;
  entries: DrizzleJournalEntry[];
}

const DRIZZLE_DIR = path.resolve(process.cwd(), "drizzle");
const JOURNAL_PATH = path.join(DRIZZLE_DIR, "meta", "_journal.json");

describe("drizzle migrations integrity", () => {
  it("has contiguous idx, strictly increasing timestamps, and matching SQL files without orphans", () => {
    const rawJournal = fs.readFileSync(JOURNAL_PATH, "utf8");
    const journal = JSON.parse(rawJournal) as DrizzleJournal;

    expect(Array.isArray(journal.entries)).toBe(true);
    expect(journal.entries.length).toBeGreaterThan(0);

    const registeredTags = new Set<string>();
    let previousWhen = -1;

    journal.entries.forEach((entry, expectedIdx) => {
      expect(entry.idx).toBe(expectedIdx);
      expect(entry.when).toBeGreaterThan(previousWhen);
      previousWhen = entry.when;

      expect(entry.tag).toMatch(/^\d{4}_/);
      registeredTags.add(entry.tag);

      const sqlPath = path.join(DRIZZLE_DIR, `${entry.tag}.sql`);
      expect(fs.existsSync(sqlPath)).toBe(true);
      expect(fs.readFileSync(sqlPath, "utf8").trim().length).toBeGreaterThan(0);
    });

    const sqlFiles = fs
      .readdirSync(DRIZZLE_DIR, { withFileTypes: true })
      .filter((dirent) => dirent.isFile() && dirent.name.endsWith(".sql"))
      .map((dirent) => dirent.name.replace(/\.sql$/, ""));

    for (const fileTag of sqlFiles) {
      expect(registeredTags.has(fileTag)).toBe(true);
    }

    const lastEntry = journal.entries[journal.entries.length - 1]!;
    const latestSnapshotName = `${String(lastEntry.idx).padStart(4, "0")}_snapshot.json`;
    const latestSnapshotPath = path.join(DRIZZLE_DIR, "meta", latestSnapshotName);
    expect(fs.existsSync(latestSnapshotPath)).toBe(true);

    const snapshot = JSON.parse(fs.readFileSync(latestSnapshotPath, "utf8")) as {
      tables?: Record<string, { columns?: Record<string, unknown> }>;
    };
    expect(snapshot.tables?.["public.design_media_assets"]).toBeDefined();
    expect(snapshot.tables?.["public.design_template_packs"]).toBeDefined();
    expect(
      snapshot.tables?.["public.design_pages"]?.columns?.sandbox_code,
    ).toBeDefined();
    expect(
      snapshot.tables?.["public.design_page_versions"]?.columns?.sandbox_code,
    ).toBeDefined();
    expect(
      snapshot.tables?.["public.features"]?.columns?.constraints,
    ).toBeDefined();
    expect(
      snapshot.tables?.["public.features"]?.columns?.non_goals,
    ).toBeDefined();
    expect(
      snapshot.tables?.["public.tasks"]?.columns?.out_of_scope,
    ).toBeDefined();
  });
});
