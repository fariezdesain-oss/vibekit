import { describe, expect, it } from "vitest";
import { diffRemovedDesignPageKeys } from "@/core/design-state";
import { diffRemovedStructureKeys } from "@/core/structure-validator";
import { removeDeletedKeysFromDependsOn } from "@/core/task-validator";
import { dashboardBulkDeleteTasksSchema } from "@/lib/schemas/task";

describe("Hard-delete pure diff & cleanup helpers", () => {
  it("computes removed parent feature keys and removed sub-feature keys on remaining parents", () => {
    const oldRows = [
      { id: "f1", parentId: null, key: "kasir" },
      { id: "sf1", parentId: "f1", key: "kasir-scan" },
      { id: "sf2", parentId: "f1", key: "kasir-nota" },
      { id: "f2", parentId: null, key: "laporan" },
      { id: "sf3", parentId: "f2", key: "laporan-harian" },
    ];
    const nextFeatures = [
      {
        key: "kasir",
        sub_features: [{ key: "kasir-scan" }],
      },
    ];

    expect(diffRemovedStructureKeys(oldRows, nextFeatures)).toEqual({
      removedFeatureKeys: ["laporan"],
      removedSubFeatureKeys: ["kasir-nota"],
      removedSubFeatureLinks: [
        { featureKey: "kasir", subFeatureKey: "kasir-nota" },
      ],
    });
  });

  it("computes removed DesignKit page keys accurately", () => {
    expect(
      diffRemovedDesignPageKeys(
        ["beranda", "kasir", "laporan", "pengaturan"],
        ["beranda", "kasir"],
      ),
    ).toEqual(["laporan", "pengaturan"]);

    expect(
      diffRemovedDesignPageKeys(["beranda", "kasir"], ["beranda", "kasir"]),
    ).toEqual([]);
  });

  it("strips deleted task keys from dependsOn arrays while preserving order", () => {
    const deleted = new Set(["T-002", "T-004"]);
    expect(
      removeDeletedKeysFromDependsOn(["T-001", "T-002", "T-003", "T-004"], deleted),
    ).toEqual(["T-001", "T-003"]);
  });

  it("validates bulk delete task keys schema cleanly", () => {
    expect(
      dashboardBulkDeleteTasksSchema.safeParse({ keys: ["T-001", "T-002"] }).success,
    ).toBe(true);
    expect(dashboardBulkDeleteTasksSchema.safeParse({ keys: [] }).success).toBe(
      false,
    );
    expect(
      dashboardBulkDeleteTasksSchema.safeParse({ keys: ["BAD"] }).success,
    ).toBe(false);
  });
});
