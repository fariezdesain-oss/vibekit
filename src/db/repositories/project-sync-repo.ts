import type { ProjectStage } from "@/core/state-machine";
import {
  computeProjectSyncState,
  findUncoveredFeatureKeys,
  type ProjectSyncState,
} from "@/core/sync-state";
import { getLatestSyncEventIds } from "./events-repo";
import { listParentFeatureKeys } from "./features-repo";
import { getPrdCompletenessForProject } from "./prd-repo";
import { getTaskCountsMap, listTaskFeatureKeys } from "./tasks-repo";

/**
 * Loads event watermarks and derives the current upstream-to-downstream sync state
 * for SSR pages and dashboards.
 */
export async function getProjectSyncStateForProject(params: {
  projectId: string;
  stage: ProjectStage;
}): Promise<ProjectSyncState> {
  const [
    prdCompleteness,
    countsMap,
    parentFeatureKeys,
    taskFeatureKeys,
    syncEvents,
  ] = await Promise.all([
    getPrdCompletenessForProject(params.projectId),
    getTaskCountsMap([params.projectId]),
    listParentFeatureKeys(params.projectId),
    listTaskFeatureKeys(params.projectId),
    getLatestSyncEventIds(params.projectId),
  ]);

  const counts = countsMap.get(params.projectId);
  const totalTasks = counts
    ? counts.todo + counts.in_progress + counts.done + counts.failed
    : 0;

  return computeProjectSyncState({
    stage: params.stage,
    prdDoneCount: prdCompleteness.done.length,
    totalTasks,
    uncoveredFeatures: findUncoveredFeatureKeys(
      parentFeatureKeys,
      taskFeatureKeys,
    ),
    events: syncEvents,
  });
}
