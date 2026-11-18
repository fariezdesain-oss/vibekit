import type { ProjectStage } from "@/core/state-machine";
import type { ProjectSyncState } from "@/core/sync-state";

export interface SyncInstructionInput {
  projectId: string;
  stage: ProjectStage;
  syncState: ProjectSyncState;
  hasStartedTasks: boolean;
}

export interface InstructionPack {
  startProjectSteps: (projectId: string) => string[];
  saveQuestionsNextSteps: (answerUrl: string) => string[];
  pendingAnswersSteps: (answerUrl: string) => string[];
  answeredAnswersSteps: () => string[];
  saveStructureNextSteps: (mapUrl?: string) => string[];
  prdNextSectionSteps: (missing: string[], prdUrl?: string) => string[];
  prdReadyForTasksSteps: () => string[];
  createTasksNextSteps: (tasksUrl?: string) => string[];
  syncNextSteps: (input: SyncInstructionInput) => string[];
  startImplementationSteps: (projectId: string) => string[];
  implementationLoopSteps: () => string[];
  implementationRules: string[];
  doneSteps: () => string[];
}
