import { eq } from "drizzle-orm";
import { deriveStageAfterTaskChange, type ProjectStage } from "@/core/state-machine";
import { removeDeletedKeysFromDependsOn } from "@/core/task-validator";
import type { AppDatabase, DbTransaction } from "@/db/client";
import { deleteTaskEventsInTx } from "@/db/repositories/events-repo";
import { features, projects, tasks } from "@/db/schema";

import { MAX_TASKS_PER_PROJECT } from "@/lib/schemas/task";

export { MAX_TASKS_PER_PROJECT };

export interface TaskCounts {
  todo: number;
  in_progress: number;
  done: number;
  failed: number;
}

export async function syncProjectStageFromTasksTx(
  tx: DbTransaction,
  projectId: string,
  currentStage: ProjectStage,
  now: Date,
  options?: { executionApproved?: boolean },
): Promise<{ nextStage: ProjectStage; allDone: boolean }> {
  const remaining = await tx
    .select({ status: tasks.status })
    .from(tasks)
    .where(eq(tasks.projectId, projectId));

  const allDone =
    remaining.length > 0 && remaining.every((t) => t.status === "done");
  const nextStage = deriveStageAfterTaskChange(
    currentStage,
    remaining.map((r) => r.status),
    options,
  );

  await tx
    .update(projects)
    .set({ stage: nextStage, updatedAt: now })
    .where(eq(projects.id, projectId));

  return { nextStage, allDone };
}

/**
 * Removes deleted task keys from remaining tasks' `dependsOn` arrays and deletes their task event history.
 */
export async function cleanupDeletedTaskReferencesTx(
  tx: DbTransaction,
  projectId: string,
  deletedTaskKeys: readonly string[],
): Promise<void> {
  if (deletedTaskKeys.length === 0) return;

  const deletedSet = new Set(deletedTaskKeys);
  const remainingTasks = await tx
    .select({ id: tasks.id, dependsOn: tasks.dependsOn })
    .from(tasks)
    .where(eq(tasks.projectId, projectId));

  for (const row of remainingTasks) {
    if (!row.dependsOn.some((depKey) => deletedSet.has(depKey))) {
      continue;
    }
    await tx
      .update(tasks)
      .set({
        dependsOn: removeDeletedKeysFromDependsOn(row.dependsOn, deletedSet),
      })
      .where(eq(tasks.id, row.id));
  }

  await deleteTaskEventsInTx(tx, projectId, deletedTaskKeys);
}

export interface FeatureBoundariesEntry {
  constraints: string[];
  nonGoals: string[];
}

export async function loadFeatureMapAndBoundariesTx(
  tx: AppDatabase | DbTransaction,
  projectId: string,
): Promise<{
  validFeatures: Map<string, Set<string>>;
  featureBoundariesMap: Map<string, FeatureBoundariesEntry>;
}> {
  const featureRows = await tx
    .select({
      id: features.id,
      parentId: features.parentId,
      key: features.key,
      constraints: features.constraints,
      nonGoals: features.nonGoals,
    })
    .from(features)
    .where(eq(features.projectId, projectId));

  const parentKeyById = new Map<string, string>();
  const validFeatures = new Map<string, Set<string>>();
  const featureBoundariesMap = new Map<string, FeatureBoundariesEntry>();

  for (const row of featureRows) {
    if (row.parentId === null) {
      parentKeyById.set(row.id, row.key);
      validFeatures.set(row.key, new Set<string>());
      featureBoundariesMap.set(row.key, {
        constraints: row.constraints ?? [],
        nonGoals: row.nonGoals ?? [],
      });
    }
  }
  for (const row of featureRows) {
    if (row.parentId !== null) {
      const parentKey = parentKeyById.get(row.parentId);
      if (parentKey) {
        validFeatures.get(parentKey)?.add(row.key);
      }
    }
  }

  return { validFeatures, featureBoundariesMap };
}

export async function loadValidFeatureMapTx(tx: DbTransaction, projectId: string) {
  const { validFeatures } = await loadFeatureMapAndBoundariesTx(tx, projectId);
  return validFeatures;
}

export async function loadFeatureBoundariesMapTx(
  tx: AppDatabase | DbTransaction,
  projectId: string,
): Promise<Map<string, FeatureBoundariesEntry>> {
  const { featureBoundariesMap } = await loadFeatureMapAndBoundariesTx(tx, projectId);
  return featureBoundariesMap;
}
