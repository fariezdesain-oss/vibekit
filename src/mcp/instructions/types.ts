export interface InstructionPack {
  startProjectSteps: (projectId: string) => string[];
  saveQuestionsNextSteps: (answerUrl: string) => string[];
  pendingAnswersSteps: (answerUrl: string) => string[];
  answeredAnswersSteps: () => string[];
  saveStructureNextSteps: () => string[];
  prdNextSectionSteps: (missing: string[]) => string[];
  createTasksNextSteps: () => string[];
  implementationLoopSteps: () => string[];
  implementationRules: string[];
  doneSteps: () => string[];
}

