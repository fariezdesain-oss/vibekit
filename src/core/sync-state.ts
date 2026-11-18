import { stageAtLeast, type ProjectStage } from "@/core/state-machine";

export interface SyncEventWatermark {
  answersSubmittedId: number;
  structureSavedId: number;
  prdUpdatedId: number;
  tasksCreatedId: number;
}

export interface ProjectSyncState {
  needsSync: boolean;
  answersUpdated: boolean;
  structureUpdated: boolean;
  structureNeedsUpdate: boolean;
  prdNeedsUpdate: boolean;
  tasksNeedsUpdate: boolean;
  uncoveredFeatures: string[];
}

export const EMPTY_SYNC_STATE: ProjectSyncState = {
  needsSync: false,
  answersUpdated: false,
  structureUpdated: false,
  structureNeedsUpdate: false,
  prdNeedsUpdate: false,
  tasksNeedsUpdate: false,
  uncoveredFeatures: [],
};

/**
 * Finds main structure feature keys that do not yet have any task mapped to them.
 */
export function findUncoveredFeatureKeys(
  parentFeatureKeys: readonly string[],
  taskFeatureKeys: readonly string[],
): string[] {
  if (parentFeatureKeys.length === 0) {
    return [];
  }
  const covered = new Set(taskFeatureKeys);
  return parentFeatureKeys.filter((key) => !covered.has(key));
}

/**
 * Derives whether upstream answer submissions or feature edits require updating
 * downstream Structure, PRD, or Kanban tasks.
 */
export function computeProjectSyncState(input: {
  stage: ProjectStage;
  prdDoneCount: number;
  totalTasks: number;
  uncoveredFeatures: readonly string[];
  events: SyncEventWatermark;
}): ProjectSyncState {
  const answersUpdated =
    stageAtLeast(input.stage, "structure") &&
    input.events.answersSubmittedId >
      Math.max(
        input.events.structureSavedId,
        input.events.prdUpdatedId,
        input.events.tasksCreatedId,
      );

  const structureUpdated =
    input.prdDoneCount > 0 &&
    input.events.structureSavedId > input.events.prdUpdatedId;

  const structureNeedsUpdate =
    stageAtLeast(input.stage, "structure") &&
    input.events.answersSubmittedId > input.events.structureSavedId;

  const uncovered =
    input.totalTasks > 0 ? [...input.uncoveredFeatures] : [];

  const prdNeedsUpdate =
    input.prdDoneCount > 0 &&
    (answersUpdated || structureUpdated || uncovered.length > 0);

  const tasksNeedsUpdate =
    input.totalTasks > 0 &&
    (answersUpdated ||
      uncovered.length > 0 ||
      (structureUpdated &&
        input.events.structureSavedId > input.events.tasksCreatedId));

  const needsSync = answersUpdated || prdNeedsUpdate || tasksNeedsUpdate;

  return {
    needsSync,
    answersUpdated,
    structureUpdated,
    structureNeedsUpdate,
    prdNeedsUpdate,
    tasksNeedsUpdate,
    uncoveredFeatures: uncovered,
  };
}
