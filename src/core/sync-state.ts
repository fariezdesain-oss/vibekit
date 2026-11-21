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
  const answersSubmitted = input.events.answersSubmittedId;
  const prdBehindAnswers =
    input.prdDoneCount > 0 && answersSubmitted > input.events.prdUpdatedId;
  const tasksBehindAnswers =
    input.totalTasks > 0 && answersSubmitted > input.events.tasksCreatedId;
  const downstreamCaughtUp =
    (input.prdDoneCount > 0 || input.totalTasks > 0) &&
    !prdBehindAnswers &&
    !tasksBehindAnswers;

  const structureNeedsUpdate =
    stageAtLeast(input.stage, "structure") &&
    answersSubmitted > input.events.structureSavedId &&
    !downstreamCaughtUp;

  const answersUpdated =
    stageAtLeast(input.stage, "structure") &&
    (prdBehindAnswers || tasksBehindAnswers || structureNeedsUpdate);

  const structureUpdated =
    input.prdDoneCount > 0 &&
    input.events.structureSavedId > input.events.prdUpdatedId;

  const uncovered =
    input.totalTasks > 0 ? [...input.uncoveredFeatures] : [];

  const prdNeedsUpdate =
    input.prdDoneCount > 0 &&
    (prdBehindAnswers || structureUpdated || uncovered.length > 0);

  const structureChangedSinceTasks =
    input.events.structureSavedId > input.events.tasksCreatedId;

  const tasksNeedsUpdate =
    input.totalTasks > 0 &&
    (tasksBehindAnswers || uncovered.length > 0 || structureChangedSinceTasks);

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
