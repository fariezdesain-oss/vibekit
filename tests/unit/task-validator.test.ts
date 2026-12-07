import { describe, expect, it } from "vitest";
import {
  detectDependencyCycle,
  validateSingleTaskDependencies,
  validateTasksBatch,
} from "@/core/task-validator";
import { createTasksSchema, dashboardUpdateTaskSchema, SYSTEM_FOUNDATION_FEATURE_KEY, TASK_DESCRIPTION_MAX_LENGTH } from "@/lib/schemas/task";
import { isThemeOrFoundationTask } from "@/design/task-handoff";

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
    out_of_scope: [],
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

  it("allows _foundation system feature_key without sub_feature_key and 4000-char descriptions", () => {
    const validFoundation = {
      ...makeTask("T-001"),
      feature_key: SYSTEM_FOUNDATION_FEATURE_KEY,
      sub_feature_key: null,
      description: "x".repeat(TASK_DESCRIPTION_MAX_LENGTH),
    };

    const parsedBatch = createTasksSchema.safeParse({
      project_id: VALID_UUID,
      tasks: [validFoundation],
    });
    expect(parsedBatch.success).toBe(true);
    if (!parsedBatch.success) return;

    const validated = validateTasksBatch(parsedBatch.data.tasks, {
      mode: "replace",
      existingTasks: [],
      validFeatures: new Map(),
    });
    expect(validated.valid).toBe(true);

    const invalidFoundationSub = validateTasksBatch(
      [{ ...parsedBatch.data.tasks[0], sub_feature_key: "sub-tidak-sah" }],
      {
        mode: "replace",
        existingTasks: [],
        validFeatures: new Map(),
      },
    );
    expect(invalidFoundationSub.valid).toBe(false);
    if (!invalidFoundationSub.valid) {
      expect(invalidFoundationSub.errors[0]).toContain("sub_feature_key");
    }

    const overLimitBatch = createTasksSchema.safeParse({
      project_id: VALID_UUID,
      tasks: [
        {
          ...validFoundation,
          description: "x".repeat(TASK_DESCRIPTION_MAX_LENGTH + 1),
        },
      ],
    });
    expect(overLimitBatch.success).toBe(false);

    expect(
      dashboardUpdateTaskSchema.safeParse({
        description: "x".repeat(TASK_DESCRIPTION_MAX_LENGTH),
      }).success,
    ).toBe(true);
    expect(
      dashboardUpdateTaskSchema.safeParse({
        description: "x".repeat(TASK_DESCRIPTION_MAX_LENGTH + 1),
      }).success,
    ).toBe(false);

    expect(
      isThemeOrFoundationTask({
        featureKey: SYSTEM_FOUNDATION_FEATURE_KEY,
        title: "Setup Next.js dan konfigurasi linting",
        description: "Inisialisasi struktur proyek dan env.",
        isFirstTask: false,
      }),
    ).toBe(true);
  });
});

