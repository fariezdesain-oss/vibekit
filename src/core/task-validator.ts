import {
  isSystemFoundationFeatureKey,
  SYSTEM_FOUNDATION_FEATURE_KEY,
  type TaskItemInput,
  type TaskStatus,
} from "@/lib/schemas/task";

export interface ExistingTaskGraphNode {
  key: string;
  status: TaskStatus;
  dependsOn: string[];
}

export type TaskBatchValidationResult =
  | { valid: true }
  | { valid: false; code: "VALIDATION_FAILED" | "CONFLICT"; errors: string[] };

export function detectDependencyCycle(
  adjacency: Map<string, string[]>,
): string[] | null {
  // 0 = unvisited, 1 = visiting (on stack), 2 = visited
  const state = new Map<string, 0 | 1 | 2>();
  const stack: string[] = [];

  function dfs(node: string): string[] | null {
    state.set(node, 1);
    stack.push(node);

    const deps = adjacency.get(node) ?? [];
    for (const dep of deps) {
      const depState = state.get(dep) ?? 0;
      if (depState === 1) {
        const cycleStart = stack.indexOf(dep);
        return [...stack.slice(cycleStart), dep];
      }
      if (depState === 0 && adjacency.has(dep)) {
        const found = dfs(dep);
        if (found) return found;
      }
    }

    stack.pop();
    state.set(node, 2);
    return null;
  }

  for (const node of adjacency.keys()) {
    if ((state.get(node) ?? 0) === 0) {
      const cycle = dfs(node);
      if (cycle) return cycle;
    }
  }

  return null;
}

/**
 * Validates `depends_on` references and cycle freedom for a single manual task
 * create or update against the project's existing task graph.
 */
export function validateSingleTaskDependencies(
  taskKey: string,
  dependsOn: readonly string[],
  existingTasks: ReadonlyArray<{ key: string; dependsOn: string[] }>,
): { valid: true } | { valid: false; message: string } {
  const knownKeys = new Set(existingTasks.map((t) => t.key));
  knownKeys.add(taskKey);

  for (const dep of dependsOn) {
    if (dep === taskKey) {
      return {
        valid: false,
        message: `Task "${taskKey}" tidak boleh bergantung pada dirinya sendiri.`,
      };
    }
    if (!knownKeys.has(dep)) {
      return {
        valid: false,
        message: `Dependensi "${dep}" tidak ditemukan di project ini.`,
      };
    }
  }

  const adj = new Map<string, string[]>(
    existingTasks.map((t) => [t.key, t.dependsOn]),
  );
  adj.set(taskKey, [...dependsOn]);
  const cycle = detectDependencyCycle(adj);
  if (cycle) {
    return {
      valid: false,
      message: `Terdeteksi siklus dependensi: ${cycle.join(" -> ")}`,
    };
  }

  return { valid: true };
}

export function validateTasksBatch(
  newTasks: TaskItemInput[],
  ctx: {
    mode: "append" | "replace";
    existingTasks: ExistingTaskGraphNode[];
    validFeatures: Map<string, Set<string>>;
  },
): TaskBatchValidationResult {
  const errors: string[] = [];

  if (ctx.mode === "replace") {
    const active = ctx.existingTasks.some(
      (t) => t.status === "in_progress" || t.status === "done",
    );
    if (active) {
      return {
        valid: false,
        code: "CONFLICT",
        errors: [
          "Mode replace ditolak karena sudah ada task yang berstatus in_progress atau done.",
        ],
      };
    }
  }

  const batchKeys = new Set<string>();
  const existingKeys = new Set(
    ctx.mode === "replace" ? [] : ctx.existingTasks.map((t) => t.key),
  );

  newTasks.forEach((task, idx) => {
    if (batchKeys.has(task.key)) {
      errors.push(`tasks[${idx}].key: key "${task.key}" duplikat dalam batch.`);
    }
    if (existingKeys.has(task.key)) {
      errors.push(
        `tasks[${idx}].key: key "${task.key}" sudah ada di project (gunakan key baru atau mode replace jika belum ada task berjalan).`,
      );
    }
    batchKeys.add(task.key);

    if (isSystemFoundationFeatureKey(task.feature_key)) {
      if (task.sub_feature_key) {
        errors.push(
          `tasks[${idx}].sub_feature_key: task fondasi ("${SYSTEM_FOUNDATION_FEATURE_KEY}") tidak memiliki sub-fitur; kosongkan sub_feature_key.`,
        );
      }
    } else {
      const subSet = ctx.validFeatures.get(task.feature_key);
      if (!subSet) {
        errors.push(
          `tasks[${idx}].feature_key: fitur "${task.feature_key}" tidak ditemukan di struktur project.`,
        );
      } else if (
        task.sub_feature_key &&
        !subSet.has(task.sub_feature_key)
      ) {
        errors.push(
          `tasks[${idx}].sub_feature_key: sub-fitur "${task.sub_feature_key}" tidak ada di bawah fitur "${task.feature_key}".`,
        );
      }
    }
  });

  const allKnownKeys = new Set<string>([...existingKeys, ...batchKeys]);
  const adjacency = new Map<string, string[]>();

  if (ctx.mode === "append") {
    for (const existing of ctx.existingTasks) {
      adjacency.set(existing.key, existing.dependsOn);
    }
  }

  newTasks.forEach((task, idx) => {
    for (const dep of task.depends_on) {
      if (!allKnownKeys.has(dep)) {
        errors.push(
          `tasks[${idx}].depends_on: dependensi "${dep}" tidak ditemukan.`,
        );
      }
      if (dep === task.key) {
        errors.push(
          `tasks[${idx}].depends_on: task "${task.key}" tidak boleh bergantung pada dirinya sendiri.`,
        );
      }
    }
    adjacency.set(task.key, task.depends_on);
  });

  const cycle = detectDependencyCycle(adjacency);
  if (cycle) {
    errors.push(
      `depends_on: terdeteksi siklus dependensi (${cycle.join(" -> ")}).`,
    );
  }

  if (errors.length > 0) {
    return { valid: false, code: "VALIDATION_FAILED", errors };
  }
  return { valid: true };
}

/**
 * Filters deleted task keys out of a task's `depends_on` list while preserving original order.
 */
export function removeDeletedKeysFromDependsOn(
  dependsOn: readonly string[],
  deletedKeySet: ReadonlySet<string>,
): string[] {
  return dependsOn.filter((key) => !deletedKeySet.has(key));
}

