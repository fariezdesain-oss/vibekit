import { describe, expect, it } from "vitest";
import { EMPTY_DESIGN_SYNC_STATE } from "@/core/sync-state";
import {
  buildDesignSyncPrompt,
  buildDesignWorkContext,
  MAX_WORK_PRD_EXCERPT_CHARS,
  slicePrdExcerpt,
} from "@/design/work-context";

describe("DesignKit work-context helpers", () => {
  it("slicePrdExcerpt returns short strings unchanged and trims long strings cleanly at newlines", () => {
    expect(slicePrdExcerpt("  Tabel users (id, email)  ", 100)).toBe(
      "Tabel users (id, email)",
    );

    const line = "CREATE TABLE orders (id uuid PRIMARY KEY, status text);";
    const repeated = Array.from({ length: 40 }, () => line).join("\n");
    const sliced = slicePrdExcerpt(repeated, 300);

    expect(sliced.length).toBeLessThan(400);
    expect(sliced).toContain("...[ringkas — lihat PRD penuh di get_prd]");
    const bodyWithoutSuffix = sliced.split("\n...[ringkas")[0]!;
    expect(bodyWithoutSuffix.endsWith(";")).toBe(true);
  });

  it("buildDesignWorkContext includes only linked features with sub_features and capped PRD excerpts", () => {
    const longUserFlow = Array.from(
      { length: 80 },
      (_, idx) => `${idx + 1}. Pengguna mengisi langkah transaksi harian.`,
    ).join("\n");

    const ctx = buildDesignWorkContext({
      pageFeatureKeys: ["layar-kasir", "fitur-terhapus"],
      structureFeatures: [
        {
          key: "layar-kasir",
          title: "Layar Kasir",
          description: "Proses transaksi penjualan harian.",
          phase: 1,
          priority: "high",
          sub_features: [
            {
              key: "pilih-barang",
              title: "Pilih Barang",
              description: "Cari produk dengan barcode atau nama.",
            },
          ],
        },
        {
          key: "laporan-bulanan",
          title: "Laporan Bulanan",
          description: "Rekap omzet dan margin per bulan.",
          phase: 2,
          priority: "medium",
          sub_features: [],
        },
      ],
      prdSections: [
        { section: "user_flow", content: longUserFlow },
        { section: "database_schema", content: "Table transactions(id, total, status)" },
        { section: "requirements", content: "   " },
        { section: "tech_stack", content: "Next.js + Postgres" },
      ],
    });

    expect(ctx.linkedFeatures).toHaveLength(1);
    expect(ctx.linkedFeatures[0]).toMatchObject({
      key: "layar-kasir",
      sub_features: [
        {
          key: "pilih-barang",
          title: "Pilih Barang",
        },
      ],
    });
    expect(ctx.relevantPrd.user_flow).toBeDefined();
    expect(ctx.relevantPrd.user_flow!.length).toBeLessThanOrEqual(
      MAX_WORK_PRD_EXCERPT_CHARS + 60,
    );
    expect(ctx.relevantPrd.database_schema).toBe(
      "Table transactions(id, total, status)",
    );
    expect(ctx.relevantPrd.requirements).toBeUndefined();
    expect("tech_stack" in ctx.relevantPrd).toBe(false);
  });

  it("buildDesignSyncPrompt formats drift reasons and status-specific guidance", () => {
    const promptDone = buildDesignSyncPrompt({
      projectId: "proj-1",
      status: "done",
      syncState: {
        ...EMPTY_DESIGN_SYNC_STATE,
        needsSync: true,
        structureChangedSinceDesign: true,
        uncoveredPhase1Features: [
          { key: "kelola-stok", title: "Kelola Stok", phase: 1 },
        ],
      },
    });
    expect(promptDone).toContain("proj-1");
    expect(promptDone).toContain("kelola-stok");
    expect(promptDone).toContain("Lanjutkan revisi");
    expect(promptDone.indexOf("Lanjutkan revisi")).toBeLessThan(
      promptDone.indexOf("add_design_pages"),
    );

    const promptBuilding = buildDesignSyncPrompt({
      projectId: "proj-2",
      status: "building",
      syncState: {
        ...EMPTY_DESIGN_SYNC_STATE,
        needsSync: true,
        prdChangedSinceDesign: true,
      },
    });
    expect(promptBuilding).toContain("pembaruan PRD");
    expect(promptBuilding).toContain("get_design_context");
  });
});
