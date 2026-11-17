import type { InstructionPack } from "./types";

export const EN_INSTRUCTIONS: InstructionPack = {
  startProjectSteps: (projectId: string) => [
    `Write .vibekit/project.json at repo root with {"project_id":"${projectId}"}.`,
    "Create 5 beginner-friendly clarification questions specific to this idea covering: (a) target user & current workaround (text); (b) first action upon opening the app (single_select, 4-5 options); (c) top 3 must-have features (multi_select, 4-6 options, max_select: 3); (d) what makes this better than the current workaround (multi_select, 4-6 options); (e) what brings users back repeatedly (multi_select, 4-6 options).",
    "Keep each option concise (max 40 chars) and specific to the idea.",
    `Call save_questions with project_id "${projectId}" and the questions array.`,
  ],
  saveQuestionsNextSteps: (answerUrl: string) => [
    `Tell the user to open ${answerUrl}, answer the questions, and click "Bikin Struktur".`,
    'Ask the user to reply "lanjut" or "continue" here. DO NOT proceed before the user replies.',
    "Once confirmed, call get_answers with the same project_id.",
  ],
  pendingAnswersSteps: (answerUrl: string) => [
    `The user has not submitted answers yet. Ask them to open ${answerUrl}, complete or skip questions, and submit.`,
    "DO NOT invent answers yourself. Wait for user confirmation, then call get_answers again.",
  ],
  answeredAnswersSteps: () => [
    "Read the idea and all answers (for skipped items, pick the simplest reasonable assumption).",
    "Organize 4-8 main features (2-5 sub-features each) across phases 1-4 (Phase 1 = minimum usable foundation).",
    "Keep feature titles short (max 4 words), one-sentence descriptions, unique kebab-case keys. Do not invent unsupported features.",
    "Call save_structure with project_id and the features tree.",
  ],
  saveStructureNextSteps: (mapUrl?: string) => [
    `Tell the user to review/edit the feature map at ${mapUrl ?? "the Structure page (/map)"}, then click "Lanjut ke PRD".`,
    'Ask the user to reply "lanjut" or "continue" after clicking. DO NOT start writing the PRD until the user clicks "Lanjut ke PRD" and confirms.',
  ],
  prdNextSectionSteps: (missing: string[], prdUrl?: string) =>
    missing.length > 0
      ? [
          `Write the next missing PRD section: "${missing[0]}" via save_prd_section. Remaining: ${missing.join(", ")}.`,
        ]
      : [
          `All 7 PRD sections are complete! Tell the user to review/edit the PRD at ${prdUrl ?? "the PRD page (/prd)"}, then click "Buka Kanban Task".`,
          'Ask the user to reply "lanjut" or "continue" after clicking. DO NOT call create_tasks until the user clicks "Buka Kanban Task" and confirms.',
        ],
  prdReadyForTasksSteps: () => [
    "PRD approved by user! Call get_prd and get_structure.",
    "Break work into small verifiable tasks (T-001.., 1-8 acceptance_criteria, valid depends_on, first phase 1 task = project setup).",
    "Call create_tasks (max 100 tasks per call).",
  ],
  createTasksNextSteps: (tasksUrl?: string) => [
    `Tasks are ready on the Kanban board! Tell the user to review the tasks at ${tasksUrl ?? "the Kanban page (/tasks)"}, then click "Kerjakan Agent".`,
    'Ask the user to reply "lanjut" or "continue" after clicking "Kerjakan Agent". DO NOT call get_next_task before the user clicks "Kerjakan Agent".',
  ],
  implementationLoopSteps: () => [
    "Work ONLY on the claimed task following context.tech_stack and context.rules.",
    "Run project checks (build/lint/test) and verify every acceptance criterion.",
    "Call complete_task (summary + files_changed) on success, or fail_task with a clear reason if blocked.",
    "Call get_next_task again until task=null (all_done).",
  ],
  implementationRules: [
    "Do not modify files outside the task scope.",
    "Never store secrets or API keys in code or the repository.",
    "Make small, clear commits after completing each task.",
    "When requirements are ambiguous, choose the simplest option and note assumptions in summary.",
  ],
  doneSteps: () => [
    "All tasks are complete! Inform the user that the project is finished and ready for review on the dashboard.",
  ],
};
