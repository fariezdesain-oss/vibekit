import type { ProjectStage } from "@/core/state-machine";
import type { ProjectSyncState } from "@/core/sync-state";

export interface SyncInstructionInput {
  projectId: string;
  stage: ProjectStage;
  syncState: ProjectSyncState;
  hasStartedTasks: boolean;
  hasTasks?: boolean;
}

export type NoNextTaskReason =
  | "all_done"
  | "no_tasks"
  | "blocked"
  | "waiting_in_progress";

export interface DesignStatusSummaryInput {
  status: string;
  approved_pages: number;
  total_pages: number;
}

export interface InstructionPack {
  startProjectSteps: (
    projectId: string,
    options?: { hasAttachments?: boolean; authEnforced?: boolean },
  ) => string[];
  saveQuestionsNextSteps: (answerUrl: string) => string[];
  pendingAnswersSteps: (answerUrl: string) => string[];
  fetchAnswersStep: (projectId: string) => string;
  answeredAnswersSteps: (options?: {
    hasAttachments?: boolean;
    authEnforced?: boolean;
  }) => string[];
  saveStructureNextSteps: (
    mapUrl?: string,
    options?: { structureApproved?: boolean },
  ) => string[];
  prdNextSectionSteps: (
    missing: string[],
    prdUrl?: string,
    designUrl?: string,
    options?: {
      prdApproved?: boolean;
      hasAttachments?: boolean;
      authEnforced?: boolean;
    },
  ) => string[];
  prdReadyForTasksSteps: (
    hasDesign?: boolean,
    options?: { hasAttachments?: boolean; authEnforced?: boolean },
  ) => string[];
  prdCompleteWithDoneDesignSteps: (prdUrl: string, designUrl: string) => string[];
  designInProgressBeforeTasksSteps: (
    design: DesignStatusSummaryInput,
    designUrl: string,
  ) => string[];
  designChangedSteps: (
    changedCount: number,
    projectId: string,
    designUrl: string,
  ) => string[];
  tasksWaitingDesignSteps: (waitingCount: number, designUrl: string) => string[];
  unlinkedDesignPagesSteps: (pageKeys: string[], projectId: string) => string[];
  createTasksNextSteps: (
    tasksUrl?: string,
    options?: { executionApproved?: boolean },
  ) => string[];
  syncNextSteps: (input: SyncInstructionInput) => string[];
  startImplementationSteps: (projectId: string) => string[];
  waitingDesignSteps: (waitingPages: string[], designUrl: string) => string[];
  implementationLoopSteps: () => string[];
  implementationRules: string[];
  noNextTaskSteps: (reason: NoNextTaskReason) => string[];
  completeTaskNextSteps: (allDone: boolean) => string[];
  failTaskNextSteps: (retryable: boolean) => string[];
  doneSteps: () => string[];
}
