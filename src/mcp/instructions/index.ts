import type { ProjectStage } from "@/core/state-machine";
import type { ProjectSyncState } from "@/core/sync-state";
import { EN_INSTRUCTIONS } from "./en";
import { ID_INSTRUCTIONS } from "./id";
import type {
  DesignStatusSummaryInput,
  InstructionPack,
  NoNextTaskReason,
} from "./types";

export type SupportedLanguage = "id" | "en";

export function getPack(language: string | undefined): InstructionPack {
  return language === "en" ? EN_INSTRUCTIONS : ID_INSTRUCTIONS;
}

export function getStartProjectSteps(params: {
  language?: string;
  projectId: string;
  hasAttachments?: boolean;
  authEnforced?: boolean;
}): string[] {
  return getPack(params.language).startProjectSteps(params.projectId, {
    hasAttachments: params.hasAttachments,
    authEnforced: params.authEnforced,
  });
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
  hasAttachments?: boolean;
  authEnforced?: boolean;
}): string[] {
  const pack = getPack(params.language);
  return params.status === "answered"
    ? pack.answeredAnswersSteps({
        hasAttachments: params.hasAttachments,
        authEnforced: params.authEnforced,
      })
    : pack.pendingAnswersSteps(params.answerUrl);
}

export function getSaveStructureNextSteps(
  language?: string,
  mapUrl?: string,
  options?: { structureApproved?: boolean },
): string[] {
  return getPack(language).saveStructureNextSteps(mapUrl, options);
}

export function getPrdSectionNextSteps(
  language: string | undefined,
  missing: string[],
  prdUrl?: string,
  designUrl?: string,
  options?: {
    prdApproved?: boolean;
    hasAttachments?: boolean;
    authEnforced?: boolean;
  },
): string[] {
  return getPack(language).prdNextSectionSteps(
    missing,
    prdUrl,
    designUrl,
    options,
  );
}

export function getCreateTasksNextSteps(
  language?: string,
  tasksUrl?: string,
  options?: { executionApproved?: boolean },
): string[] {
  return getPack(language).createTasksNextSteps(tasksUrl, options);
}

export function getImplementationLoopSteps(language?: string): string[] {
  return getPack(language).implementationLoopSteps();
}

export function getImplementationRules(language?: string): string[] {
  return getPack(language).implementationRules;
}

export function getNoNextTaskSteps(
  language: string | undefined,
  reason: NoNextTaskReason,
): string[] {
  return getPack(language).noNextTaskSteps(reason);
}

export function getWaitingDesignSteps(
  language: string | undefined,
  waitingPages: string[],
  designUrl: string,
): string[] {
  return getPack(language).waitingDesignSteps(waitingPages, designUrl);
}

export function getUnlinkedDesignPagesSteps(
  language: string | undefined,
  pageKeys: string[],
  projectId: string,
): string[] {
  return getPack(language).unlinkedDesignPagesSteps(pageKeys, projectId);
}

export function getCompleteTaskNextSteps(
  language: string | undefined,
  allDone: boolean,
): string[] {
  return getPack(language).completeTaskNextSteps(allDone);
}

export function getFailTaskNextSteps(
  language: string | undefined,
  retryable: boolean,
): string[] {
  return getPack(language).failTaskNextSteps(retryable);
}

export function getStatusNextSteps(params: {
  language?: string;
  projectId: string;
  stage: ProjectStage;
  hasQuestions: boolean;
  answersSubmitted: boolean;
  structureApproved?: boolean;
  prdApproved?: boolean;
  executionApproved?: boolean;
  prdMissing: string[];
  syncState?: ProjectSyncState;
  hasStartedTasks?: boolean;
  hasTasks?: boolean;
  design?: DesignStatusSummaryInput | null;
  tasksWaitingDesign?: number;
  tasksDesignChanged?: number;
  unlinkedDesignPages?: string[];
  hasAttachments?: boolean;
  authEnforced?: boolean;
  answerUrl?: string;
  mapUrl?: string;
  prdUrl?: string;
  tasksUrl?: string;
  designUrl?: string;
}): string[] {
  const pack = getPack(params.language);
  const answerUrl =
    params.answerUrl ?? `/app/p/${params.projectId}/questions`;
  const mapUrl = params.mapUrl ?? `/app/p/${params.projectId}/map`;
  const prdUrl = params.prdUrl ?? `/app/p/${params.projectId}/prd`;
  const tasksUrl = params.tasksUrl ?? `/app/p/${params.projectId}/tasks`;
  const designUrl = params.designUrl ?? `/designkit/p/${params.projectId}`;

  if (
    params.syncState?.needsSync &&
    (params.stage === "structure" ||
      params.stage === "prd" ||
      params.stage === "tasks" ||
      params.stage === "implementation" ||
      params.stage === "done")
  ) {
    return pack.syncNextSteps({
      projectId: params.projectId,
      stage: params.stage,
      syncState: params.syncState,
      hasStartedTasks: Boolean(params.hasStartedTasks),
      hasTasks: params.hasTasks,
    });
  }

  const designNoticeSteps: string[] = [];
  if ((params.tasksDesignChanged ?? 0) > 0) {
    designNoticeSteps.push(
      ...pack.designChangedSteps(
        params.tasksDesignChanged ?? 0,
        params.projectId,
        designUrl,
      ),
    );
  }
  if ((params.tasksWaitingDesign ?? 0) > 0) {
    designNoticeSteps.push(
      ...pack.tasksWaitingDesignSteps(params.tasksWaitingDesign ?? 0, designUrl),
    );
  }
  if ((params.unlinkedDesignPages?.length ?? 0) > 0) {
    designNoticeSteps.push(
      ...pack.unlinkedDesignPagesSteps(
        params.unlinkedDesignPages ?? [],
        params.projectId,
      ),
    );
  }

  switch (params.stage) {
    case "idea":
      return pack.startProjectSteps(params.projectId, {
        hasAttachments: params.hasAttachments,
        authEnforced: params.authEnforced,
      });
    case "questions":
      if (!params.hasQuestions) {
        return pack.startProjectSteps(params.projectId, {
          hasAttachments: params.hasAttachments,
          authEnforced: params.authEnforced,
        });
      }
      if (!params.answersSubmitted) {
        return pack.pendingAnswersSteps(answerUrl);
      }
      return [
        pack.fetchAnswersStep(params.projectId),
        ...pack.answeredAnswersSteps({
          hasAttachments: params.hasAttachments,
          authEnforced: params.authEnforced,
        }),
      ];
    case "structure":
      if (!params.structureApproved) {
        return pack.saveStructureNextSteps(mapUrl);
      }
      return pack.prdNextSectionSteps(params.prdMissing, prdUrl, designUrl, {
        hasAttachments: params.hasAttachments,
        authEnforced: params.authEnforced,
      });
    case "prd":
      if (params.prdMissing.length === 0) {
        if (params.prdApproved === false) {
          if (params.design?.status === "done") {
            return pack.prdCompleteWithDoneDesignSteps(prdUrl, designUrl);
          }
          if (params.design && params.design.status !== "done") {
            return pack.designInProgressBeforeTasksSteps(params.design, designUrl);
          }
          return pack.prdNextSectionSteps([], prdUrl, designUrl, {
            hasAttachments: params.hasAttachments,
            authEnforced: params.authEnforced,
          });
        }
        const taskSteps = pack.prdReadyForTasksSteps(
          Boolean(params.design),
          {
            hasAttachments: params.hasAttachments,
            authEnforced: params.authEnforced,
          },
        );
        if (params.design && params.design.status !== "done") {
          return [
            ...pack.designInProgressBeforeTasksSteps(params.design, designUrl),
            ...taskSteps,
          ];
        }
        return taskSteps;
      }
      return pack.prdNextSectionSteps(params.prdMissing, prdUrl, designUrl, {
        hasAttachments: params.hasAttachments,
        authEnforced: params.authEnforced,
      });
    case "tasks":
      if (params.executionApproved === false) {
        return [
          ...designNoticeSteps,
          ...pack.createTasksNextSteps(tasksUrl),
        ];
      }
      return [
        ...designNoticeSteps,
        ...pack.startImplementationSteps(params.projectId),
        ...pack.implementationLoopSteps(),
      ];
    case "implementation":
      return [
        ...designNoticeSteps,
        ...pack.startImplementationSteps(params.projectId),
        ...pack.implementationLoopSteps(),
      ];
    case "done":
      return designNoticeSteps.length > 0
        ? [...designNoticeSteps, ...pack.doneSteps()]
        : pack.doneSteps();
  }
}
