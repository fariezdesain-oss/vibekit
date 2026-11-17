export interface InstructionPack {
  startProjectSteps: (projectId: string) => string[];
  saveQuestionsNextSteps: (answerUrl: string) => string[];
  pendingAnswersSteps: (answerUrl: string) => string[];
  answeredAnswersSteps: () => string[];
  saveStructureNextSteps: (mapUrl?: string) => string[];
  prdNextSectionSteps: (missing: string[], prdUrl?: string) => string[];
  prdReadyForTasksSteps: () => string[];
  createTasksNextSteps: (tasksUrl?: string) => string[];
  implementationLoopSteps: () => string[];
  implementationRules: string[];
  doneSteps: () => string[];
}
