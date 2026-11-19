import type { ProjectStage } from "@/core/state-machine";
import type { ProjectSyncState } from "@/core/sync-state";

export interface SyncInstructionInput {
  projectId: string;
  stage: ProjectStage;
  syncState: ProjectSyncState;
  hasStartedTasks: boolean;
}

export type NoNextTaskReason = "all_done" | "blocked" | "waiting_in_progress";

export interface InstructionPack {
  startProjectSteps: (projectId: string) => string[];
  saveQuestionsNextSteps: (answerUrl: string) => string[];
  pendingAnswersSteps: (answerUrl: string) => string[];
  fetchAnswersStep: (projectId: string) => string;
  answeredAnswersSteps: () => string[];
  saveStructureNextSteps: (mapUrl?: string) => string[];
  prdNextSectionSteps: (missing: string[], prdUrl?: string) => string[];
  prdReadyForTasksSteps: () => string[];
  createTasksNextSteps: (tasksUrl?: string) => string[];
  syncNextSteps: (input: SyncInstructionInput) => string[];
  startImplementationSteps: (projectId: string) => string[];
  implementationLoopSteps: () => string[];
  implementationRules: string[];
  noNextTaskSteps: (reason: NoNextTaskReason) => string[];
  completeTaskNextSteps: (allDone: boolean) => string[];
  failTaskNextSteps: (retryable: boolean) => string[];
  doneSteps: () => string[];
}
