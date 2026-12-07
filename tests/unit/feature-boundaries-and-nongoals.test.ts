import { beforeEach, describe, expect, it, vi } from "vitest";
import { inspectPrdBoundaries } from "@/core/prd-boundaries";
import { parseBoundaryLines } from "@/core/structure-validator";
import { buildDesignWorkContext } from "@/design/work-context";
import { features, projects, tasks } from "@/db/schema";
import {
  dashboardStructureSchema,
  saveStructureSchema,
} from "@/lib/schemas/structure";
import { SYSTEM_FOUNDATION_FEATURE_KEY } from "@/lib/schemas/task";

const mockSelect = vi.fn();
const mockInsert = vi.fn();
const mockUpdate = vi.fn();
const mockDelete = vi.fn();

vi.mock("@/db/client", () => ({
  getDb: vi.fn(),
  withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      select: mockSelect,
      insert: mockInsert,
      update: mockUpdate,
      delete: mockDelete,
    }),
}));

import { createTasksTx } from "@/db/repositories/tasks/lifecycle";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

function makeStructureFeature(
  idx: number,
  phase: number,
  overrides: { constraints?: string[]; non_goals?: string[] } = {},
) {
  return {
    key: `fitur-${idx}`,
    title: `Fitur ${idx}`,
    description: `Deskripsi fitur ${idx}.`,
    phase,
    priority: "high" as const,
    sub_features: [
      { key: `sub-${idx}`, title: `Sub ${idx}`, description: "" },
    ],
    ...overrides,
  };
}

describe("3-Sided Anti-Guessing Feature Contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces constraints and non_goals for Phase 1 in saveStructureSchema while allowing Phase 2-4 and dashboardStructureSchema", () => {
    const missingPhase1Constraints = saveStructureSchema.safeParse({
      project_id: VALID_UUID,
      features: [
        makeStructureFeature(1, 1, { constraints: [], non_goals: ["Tidak multi-tenant"] }),
        makeStructureFeature(2, 2),
        makeStructureFeature(3, 3),
      ],
    });
    expect(missingPhase1Constraints.success).toBe(false);

    const missingPhase1NonGoals = saveStructureSchema.safeParse({
      project_id: VALID_UUID,
      features: [
        makeStructureFeature(1, 1, { constraints: ["Maks 1 sesi aktif"], non_goals: [] }),
        makeStructureFeature(2, 2),
        makeStructureFeature(3, 3),
      ],
    });
    expect(missingPhase1NonGoals.success).toBe(false);

    const validMcpStructure = saveStructureSchema.safeParse({
      project_id: VALID_UUID,
      features: [
        makeStructureFeature(1, 1, {
          constraints: ["Maks 1 kupon per transaksi"],
          non_goals: ["Tidak mendukung voucher gabungan"],
        }),
        makeStructureFeature(2, 2),
        makeStructureFeature(3, 4),
      ],
    });
    expect(validMcpStructure.success).toBe(true);

    const dashboardQuickEdit = dashboardStructureSchema.safeParse({
      features: [makeStructureFeature(1, 1), makeStructureFeature(2, 2)],
    });
    expect(dashboardQuickEdit.success).toBe(true);
    if (dashboardQuickEdit.success) {
      expect(dashboardQuickEdit.data.features[0]?.constraints).toEqual([]);
      expect(dashboardQuickEdit.data.features[0]?.non_goals).toEqual([]);
    }
  });

  it("inspectPrdBoundaries emits non-blocking warnings when requirements or core_features lack Batasan or Non-Goals", () => {
    const missingBoth = inspectPrdBoundaries(
      "requirements",
      "# Kebutuhan\n\n- User bisa login dengan email.",
      "id",
    );
    expect(missingBoth.hasConstraints).toBe(false);
    expect(missingBoth.hasNonGoals).toBe(false);
    expect(missingBoth.warnings).toHaveLength(2);

    const completeId = inspectPrdBoundaries(
      "core_features",
      "## Fitur Kasir\n\n## Batasan\n- Maks 100 item per struk.\n\n## Non-Goals\n- Tidak mendukung pembayaran kripto.",
      "id",
    );
    expect(completeId.hasConstraints).toBe(true);
    expect(completeId.hasNonGoals).toBe(true);
    expect(completeId.warnings).toEqual([]);

    const completeEn = inspectPrdBoundaries(
      "requirements",
      "## Functional Requirements\n\n### Constraints\n- Max 2 MB upload.\n\n### Out of Scope\n- No video transcoding.",
      "en",
    );
    expect(completeEn.warnings).toEqual([]);

    const unrelatedSection = inspectPrdBoundaries(
      "overview",
      "# Ringkasan Aplikasi",
      "id",
    );
    expect(unrelatedSection.warnings).toEqual([]);
  });

  it("createTasksTx enforces out_of_scope on feature tasks when parent feature lacks non_goals and skips when non_goals exists or feature is _foundation", async () => {
    let featureRows: Array<Record<string, unknown>> = [
      {
        id: "f-1",
        parentId: null,
        key: "kasir",
        constraints: [],
        nonGoals: [],
      },
      {
        id: "sf-1",
        parentId: "f-1",
        key: "bayar",
        constraints: [],
        nonGoals: [],
      },
    ];
    const insertedTasks: Array<Record<string, unknown>> = [];

    mockSelect.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === projects) {
            return {
              limit: () => ({
                for: async () => [
                  { id: "proj-1", userId: "u-1", stage: "prd", title: "Kasir" },
                ],
              }),
            };
          }
          if (table === features) {
            return Promise.resolve(featureRows);
          }
          if (table === tasks) {
            return Promise.resolve([]);
          }
          return Object.assign(Promise.resolve([]), {
            limit: async () => [],
            orderBy: async () => [],
          });
        },
      }),
    }));

    mockInsert.mockImplementation((table: unknown) => ({
      values: (vals: unknown) => {
        if (table === tasks && Array.isArray(vals)) {
          insertedTasks.push(...(vals as Array<Record<string, unknown>>));
        }
        return {
          returning: async () => (Array.isArray(vals) ? vals : [vals]),
        };
      },
    }));
    mockUpdate.mockImplementation(() => ({
      set: () => ({ where: async () => [] }),
    }));
    mockDelete.mockImplementation(() => ({
      where: async () => [],
    }));

    const rejected = await createTasksTx({
      userId: "u-1",
      projectId: "proj-1",
      mode: "append",
      items: [
        {
          key: "T-001",
          title: "Buat form pembayaran kasir",
          description: "Implementasi form transaksi.",
          feature_key: "kasir",
          sub_feature_key: "bayar",
          phase: 1,
          priority: "high",
          acceptance_criteria: ["Transaksi tersimpan"],
          out_of_scope: [],
          depends_on: [],
        },
      ],
    });
    expect(rejected).toMatchObject({
      ok: false,
      code: "VALIDATION_FAILED",
    });

    const foundationAllowed = await createTasksTx({
      userId: "u-1",
      projectId: "proj-1",
      mode: "append",
      items: [
        {
          key: "T-001",
          title: "Setup struktur awal proyek",
          description: "Setup database dan layout.",
          feature_key: SYSTEM_FOUNDATION_FEATURE_KEY,
          phase: 1,
          priority: "high",
          acceptance_criteria: ["Server siap"],
          out_of_scope: [],
          depends_on: [],
        },
      ],
    });
    expect(foundationAllowed.ok).toBe(true);

    const withOutOfScope = await createTasksTx({
      userId: "u-1",
      projectId: "proj-1",
      mode: "append",
      items: [
        {
          key: "T-002",
          title: "Buat form pembayaran kasir",
          description: "Implementasi form transaksi.",
          feature_key: "kasir",
          sub_feature_key: "bayar",
          phase: 1,
          priority: "high",
          acceptance_criteria: ["Transaksi tersimpan"],
          out_of_scope: ["Jangan ubah modul laporan keuangan"],
          depends_on: [],
        },
      ],
    });
    expect(withOutOfScope.ok).toBe(true);

    featureRows = [
      {
        id: "f-1",
        parentId: null,
        key: "kasir",
        constraints: ["Maks 1 pembayaran tunai"],
        nonGoals: ["Tidak mendukung split bill"],
      },
      {
        id: "sf-1",
        parentId: "f-1",
        key: "bayar",
        constraints: [],
        nonGoals: [],
      },
    ];

    const withParentNonGoals = await createTasksTx({
      userId: "u-1",
      projectId: "proj-1",
      mode: "append",
      items: [
        {
          key: "T-003",
          title: "Cetak struk pembayaran",
          description: "Menampilkan pratinjau struk.",
          feature_key: "kasir",
          phase: 1,
          priority: "medium",
          acceptance_criteria: ["Struk tampil rapi"],
          out_of_scope: [],
          depends_on: [],
        },
      ],
    });
    expect(withParentNonGoals.ok).toBe(true);
    expect(insertedTasks.some((t) => t.key === "T-002")).toBe(true);
  });

  it("buildDesignWorkContext propagates constraints and non_goals to linkedFeatures", () => {
    const context = buildDesignWorkContext({
      pageFeatureKeys: ["kasir"],
      structureFeatures: [
        {
          key: "kasir",
          title: "Layar Kasir",
          description: "Halaman transaksi cepat.",
          phase: 1,
          priority: "high",
          constraints: ["Harus bisa dioperasikan dengan keyboard shortcut"],
          non_goals: ["Tidak menampilkan grafik analitik bulanan di layar kasir"],
          sub_features: [
            {
              key: "keranjang",
              title: "Keranjang",
              description: "Daftar item belanja.",
            },
          ],
        },
      ],
      prdSections: [],
    });

    expect(context.linkedFeatures).toEqual([
      expect.objectContaining({
        key: "kasir",
        constraints: ["Harus bisa dioperasikan dengan keyboard shortcut"],
        non_goals: ["Tidak menampilkan grafik analitik bulanan di layar kasir"],
      }),
    ]);
  });

  it("parseBoundaryLines trims whitespace, filters short lines, and respects maxItems and maxLength", () => {
    const parsed = parseBoundaryLines(
      "  ok \n  Batasan pertama valid  \n\n" +
        Array.from({ length: 10 }, (_, i) => `Aturan ke-${i + 2} panjang`).join("\n"),
      3,
      8,
      20,
    );

    expect(parsed).toHaveLength(8);
    expect(parsed[0]).toBe("Batasan pertama vali");
  });
});
