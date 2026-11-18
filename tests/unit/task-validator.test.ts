import { describe, expect, it } from "vitest";
import {
  detectDependencyCycle,
  validateSingleTaskDependencies,
  validateTasksBatch,
} from "@/core/task-validator";
import { createTasksSchema, dashboardUpdateTaskSchema } from "@/lib/schemas/task";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

function makeTask(key: string, dependsOn: string[] = []) {
  return {
    key,
    title: `Kerjakan task ${key} dengan benar`,
    description: `Deskripsi lengkap untuk mengerjakan task ${key} sesuai PRD.`,
    feature_key: "layar-kasir",
    sub_feature_key: "pilih-barang",
    phase: 1,
    priority: "high" as const,
    acceptance_criteria: ["Tampil dengan benar dan lulus pengujian unit"],
    depends_on: dependsOn,
  };
}

describe("Task validator and cycle detection", () => {
  const validFeatures = new Map<string, Set<string>>([
    ["layar-kasir", new Set(["pilih-barang", "hitung-total"])],
  ]);

  it("accepts valid acyclic tasks referencing known feature and sub-feature", () => {
    const parsed = createTasksSchema.safeParse({
      project_id: VALID_UUID,
      mode: "append",
      tasks: [makeTask("T-001"), makeTask("T-002", ["T-001"])],
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = validateTasksBatch(parsed.data.tasks, {
      mode: "append",
      existingTasks: [],
      validFeatures,
    });
    expect(result.valid).toBe(true);
  });

  it("rejects unknown feature_key or sub_feature_key", () => {
    const badFeature = { ...makeTask("T-001"), feature_key: "tidak-ada" };
    const res1 = validateTasksBatch([badFeature], {
      mode: "append",
      existingTasks: [],
      validFeatures,
    });
    expect(res1.valid).toBe(false);

    const badSub = { ...makeTask("T-001"), sub_feature_key: "sub-palsu" };
    const res2 = validateTasksBatch([badSub], {
      mode: "append",
      existingTasks: [],
      validFeatures,
    });
    expect(res2.valid).toBe(false);
  });

  it("rejects dependency cycles (2-node and 3-node) and unknown depends_on keys", () => {
    expect(
      detectDependencyCycle(
        new Map([
          ["T-001", ["T-002"]],
          ["T-002", ["T-001"]],
        ]),
      ),
    ).not.toBeNull();

    expect(
      detectDependencyCycle(
        new Map([
          ["T-001", ["T-003"]],
          ["T-002", ["T-001"]],
          ["T-003", ["T-002"]],
        ]),
      ),
    ).not.toBeNull();

    const unknownDep = validateTasksBatch([makeTask("T-001", ["T-999"])], {
      mode: "append",
      existingTasks: [],
      validFeatures,
    });
    expect(unknownDep.valid).toBe(false);
  });

  it("validates single manual task dependencies and rejects empty PATCH updates", () => {
    const existing = [
      { key: "T-001", dependsOn: [] },
      { key: "T-002", dependsOn: ["T-001"] },
    ];

    expect(
      validateSingleTaskDependencies("T-003", ["T-002"], existing).valid,
    ).toBe(true);
    expect(
      validateSingleTaskDependencies("T-003", ["T-003"], existing).valid,
    ).toBe(false);
    expect(
      validateSingleTaskDependencies("T-003", ["T-999"], existing).valid,
    ).toBe(false);
    expect(
      validateSingleTaskDependencies("T-001", ["T-002"], existing).valid,
    ).toBe(false);

    expect(dashboardUpdateTaskSchema.safeParse({}).success).toBe(false);
    expect(dashboardUpdateTaskSchema.safeParse({ status: "done" }).success).toBe(
      true,
    );
  });
});

