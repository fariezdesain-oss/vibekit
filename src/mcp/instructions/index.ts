import type { ProjectStage } from "@/core/state-machine";
import { EN_INSTRUCTIONS } from "./en";
import { ID_INSTRUCTIONS } from "./id";
import type { InstructionPack } from "./types";

export type SupportedLanguage = "id" | "en";

export function getPack(language: string | undefined): InstructionPack {
  return language === "en" ? EN_INSTRUCTIONS : ID_INSTRUCTIONS;
}

export function getStartProjectSteps(params: {
  language?: string;
  projectId: string;
}): string[] {
  return getPack(params.language).startProjectSteps(params.projectId);
}

export function getSaveQuestionsNextSteps(params: {
  language?: string;
  answerUrl: string;
}): string[] {
  return getPack(params.language).saveQuestionsNextSteps(params.answerUrl);
}

export function getAnswersNextSteps(params: {
  language?: string;
  status: "pending" | "answered";
  answerUrl: string;
}): string[] {
  const pack = getPack(params.language);
  return params.status === "answered"
    ? pack.answeredAnswersSteps()
    : pack.pendingAnswersSteps(params.answerUrl);
}

export function getSaveStructureNextSteps(language?: string): string[] {
  return getPack(language).saveStructureNextSteps();
}

export function getPrdSectionNextSteps(
  language: string | undefined,
  missing: string[],
): string[] {
  return getPack(language).prdNextSectionSteps(missing);
}

export function getCreateTasksNextSteps(language?: string): string[] {
  return getPack(language).createTasksNextSteps();
}

export function getImplementationLoopSteps(language?: string): string[] {
  return getPack(language).implementationLoopSteps();
}

export function getImplementationRules(language?: string): string[] {
  return getPack(language).implementationRules;
}

export function getStatusNextSteps(params: {
  language?: string;
  projectId: string;
  stage: ProjectStage;
  hasQuestions: boolean;
  answersSubmitted: boolean;
  prdMissing: string[];
  answerUrl?: string;
}): string[] {
  const pack = getPack(params.language);
  const answerUrl =
    params.answerUrl ?? `/app/p/${params.projectId}/questions`;

  switch (params.stage) {
    case "idea":
      return pack.startProjectSteps(params.projectId);
    case "questions":
      if (!params.hasQuestions) {
        return pack.startProjectSteps(params.projectId);
      }
      if (!params.answersSubmitted) {
        return pack.pendingAnswersSteps(answerUrl);
      }
      return [
        `Panggil get_answers dengan project_id "${params.projectId}".`,
        ...pack.answeredAnswersSteps(),
      ];
    case "structure":
    case "prd":
      return pack.prdNextSectionSteps(params.prdMissing);
    case "tasks":
    case "implementation":
      return [
        `Panggil get_next_task dengan project_id "${params.projectId}" dan lanjutkan implementasi.`,
        ...pack.implementationLoopSteps(),
      ];
    case "done":
      return pack.doneSteps();
  }
}

