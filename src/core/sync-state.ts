import { stageAtLeast, type ProjectStage } from "@/core/state-machine";

export interface SyncEventWatermark {
  answersSubmittedId: number;
  structureSavedId: number;
  prdUpdatedId: number;
  tasksCreatedId: number;
  designUpdatedId?: number;
}

export interface DesignFeatureSummary {
  key: string;
  title: string;
  phase: number;
}

export interface DesignSyncState {
  needsSync: boolean;
  structureChangedSinceDesign: boolean;
  prdChangedSinceDesign: boolean;
  uncoveredPhase1Features: DesignFeatureSummary[];
  uncoveredLaterPhaseFeatures: DesignFeatureSummary[];
}

export const EMPTY_DESIGN_SYNC_STATE: DesignSyncState = {
  needsSync: false,
  structureChangedSinceDesign: false,
  prdChangedSinceDesign: false,
  uncoveredPhase1Features: [],
  uncoveredLaterPhaseFeatures: [],
};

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
    input.prdDoneCount > 0 && (prdBehindAnswers || structureUpdated);

  const structureChangedSinceTasks =
    input.events.structureSavedId > input.events.tasksCreatedId;
  const prdChangedSinceTasks =
    input.prdDoneCount > 0 &&
    input.events.prdUpdatedId > input.events.tasksCreatedId;

  const tasksNeedsUpdate =
    input.totalTasks > 0 &&
    (tasksBehindAnswers ||
      uncovered.length > 0 ||
      structureChangedSinceTasks ||
      prdChangedSinceTasks);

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

/**
 * Partitions parent structure features not yet referenced by any DesignKit page
 * into required Phase 1 items vs optional Phase 2–4 items.
 */
export function findUncoveredDesignFeatures(
  parentFeatures: readonly DesignFeatureSummary[],
  designPages: ReadonlyArray<{ featureKeys?: readonly string[] | null }>,
): {
  uncoveredPhase1: DesignFeatureSummary[];
  uncoveredLaterPhase: DesignFeatureSummary[];
} {
  if (parentFeatures.length === 0) {
    return { uncoveredPhase1: [], uncoveredLaterPhase: [] };
  }
  const coveredKeys = new Set<string>();
  for (const page of designPages) {
    for (const key of page.featureKeys ?? []) {
      coveredKeys.add(key);
    }
  }
  const uncoveredPhase1: DesignFeatureSummary[] = [];
  const uncoveredLaterPhase: DesignFeatureSummary[] = [];
  for (const feature of parentFeatures) {
    if (coveredKeys.has(feature.key)) continue;
    if (feature.phase === 1) {
      uncoveredPhase1.push(feature);
    } else {
      uncoveredLaterPhase.push(feature);
    }
  }
  return { uncoveredPhase1, uncoveredLaterPhase };
}

/**
 * Derives whether upstream Structure or PRD updates happened after the latest
 * DesignKit plan/page mutation, or whether Phase 1 features lack DesignKit pages.
 */
export function computeDesignSyncState(input: {
  designStatus: "not_started" | "planning" | "plan_ready" | "building" | "done";
  designPages: ReadonlyArray<{ featureKeys?: readonly string[] | null }>;
  parentFeatures: readonly DesignFeatureSummary[];
  events: SyncEventWatermark;
}): DesignSyncState {
  if (input.designStatus === "not_started") {
    return EMPTY_DESIGN_SYNC_STATE;
  }

  const { uncoveredPhase1, uncoveredLaterPhase } = findUncoveredDesignFeatures(
    input.parentFeatures,
    input.designPages,
  );

  const designUpdatedId = input.events.designUpdatedId ?? 0;
  const hasPages = input.designPages.length > 0;
  const structureChangedSinceDesign =
    designUpdatedId > 0 && input.events.structureSavedId > designUpdatedId;
  const prdChangedSinceDesign =
    designUpdatedId > 0 && input.events.prdUpdatedId > designUpdatedId;
  const uncoveredPhase1Features = hasPages ? uncoveredPhase1 : [];
  const uncoveredLaterPhaseFeatures = hasPages ? uncoveredLaterPhase : [];

  const needsSync =
    structureChangedSinceDesign ||
    prdChangedSinceDesign ||
    uncoveredPhase1Features.length > 0;

  return {
    needsSync,
    structureChangedSinceDesign,
    prdChangedSinceDesign,
    uncoveredPhase1Features,
    uncoveredLaterPhaseFeatures,
  };
}
