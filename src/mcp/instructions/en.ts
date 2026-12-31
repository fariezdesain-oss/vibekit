import { stageAtLeast } from "@/core/state-machine";
import type { InstructionPack } from "./types";

export const EN_INSTRUCTIONS: InstructionPack = {
  startProjectSteps: (
    projectId: string,
    options?: { hasAttachments?: boolean; authEnforced?: boolean },
  ) => [
    `Write .vibekit/project.json at repo root with {"project_id":"${projectId}"}.`,
    ...(options?.hasAttachments
      ? [
          "The user attached reference files with their Idea (see idea_attachments and any image blocks in this response). Read all attached documents and images first before crafting questions, and avoid asking redundant questions already answered in the attachments.",
        ]
      : []),
    ...(options?.authEnforced
      ? [
          "Register/login requirements detected: the default auth backend policy is Better Auth (https://better-auth.com/). Ensure your clarification questions confirm login methods (Email+Password, OAuth Google/GitHub, email verification, or user roles) instead of guessing.",
        ]
      : []),
    "Create 6-8 clarification questions in plain language covering: (a) target roles & current workflow/workaround (type: text); (b) first screen/action when opening the app (single_select, 4-5 options); (c) desired core features (multi_select, flexible up to 30 options max tailored to the user's idea, e.g. 8-20+ relevant features as needed without padding irrelevant items, DO NOT cap with max_select so users can pick freely); (d) main step-by-step workflow & explicit business constraints like roles/quotas/payment rules (type: text); (e) what MUST NOT be built / explicit Non-Goals or exclusions (type: text); (f) required outputs, reports, or external integrations (multi_select, relevant options up to 30 max, no max_select); (g) strengths, UI style notes, or other constraints (type: text).",
    "Every option in single_select and multi_select MUST be an object { label, description }: keep label concise (max 40 chars) and specific to the idea, and write description (10-280 chars) explaining the purpose or brief workflow of that option (rendered as a UI tooltip so users understand each choice). Keep allow_other=true.",
    `Call save_questions with project_id "${projectId}" and the questions array. If the user explicitly specified platforms, database mode (local/non_local), or a starter template in the idea text or attachments while those project fields are still empty, you may populate them via the optional platforms, storage_mode, and template_slug parameters on save_questions.`,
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
  fetchAnswersStep: (projectId: string) =>
    `Call get_answers with project_id "${projectId}".`,
  answeredAnswersSteps: (options?: {
    hasAttachments?: boolean;
    authEnforced?: boolean;
  }) => [
    options?.hasAttachments
      ? "Read the idea, all attached Idea files (idea_attachments & image blocks in get_answers), and all user answers (for skipped items, rely on attachment facts or the simplest reasonable assumption)."
      : "Read the idea and all answers (for skipped items, pick the simplest reasonable assumption).",
    "Organize 4-8 main features (up to 24 features, 1-12 sub-features each) across phases 1-6 (typically 1-4; phases 5-6 for large-scale expansion; Phase 1 = minimum usable foundation).",
    "Keep feature titles short (max 4 words), one-sentence descriptions, unique kebab-case keys. For every feature (MANDATORY on all Phase 1 features), fill at least 1 item in constraints (business/technical limits) and at least 1 item in non_goals (what is FORBIDDEN to build). Do not invent unsupported features.",
    ...(options?.authEnforced
      ? [
          "Since Better Auth policy is active, specify Better Auth in the auth feature's constraints and forbid manual password hashing / custom JWT / custom session tables in non_goals.",
        ]
      : []),
    "Call save_structure with project_id and the features tree.",
  ],
  saveStructureNextSteps: (mapUrl?: string, options?: { structureApproved?: boolean }) =>
    options?.structureApproved
      ? [
          "Structure saved and structure approval is already active! Continue reviewing (get_prd) or updating PRD sections (save_prd_section).",
        ]
      : [
          `Tell the user to review/edit the feature map at ${mapUrl ?? "the Structure page (/map)"}, then click "Lanjut ke PRD".`,
          'Ask the user to reply "lanjut" or "continue" after clicking. DO NOT start writing the PRD until the user clicks "Lanjut ke PRD" and confirms.',
        ],
  prdNextSectionSteps: (
    missing: string[],
    prdUrl?: string,
    designUrl?: string,
    options?: {
      prdApproved?: boolean;
      hasAttachments?: boolean;
      authEnforced?: boolean;
    },
  ) =>
    missing.length > 0
      ? [
          `Write the next missing PRD section: "${missing[0]}" via save_prd_section. Remaining: ${missing.join(", ")}. Ensure "requirements" and "core_features" include explicit "## Constraints" and "## Non-Goals" subsections.`,
          ...(options?.authEnforced
            ? [
                'Auto-Better-Auth policy is active: ensure "tech_stack", "architecture", and "database_schema" specify Better Auth (vibekit://guides/better-auth) with its core user, session, account, and verification tables.',
              ]
            : []),
          ...(options?.hasAttachments
            ? [
                "This project has Idea file attachments — call get_project_attachments if you need to re-read full document text or original reference images while writing the PRD.",
              ]
            : []),
        ]
      : options?.prdApproved
        ? [
            "All 7 PRD sections are complete and the PRD gate is already approved! Call get_project_status or proceed with the active project stage.",
          ]
        : [
            `All 7 PRD sections are complete! Tell the user to review/edit the PRD at ${prdUrl ?? "the PRD page (/prd)"}.`,
            `Ask if the user wants to design the UI in DesignKit first (recommended for UI projects at ${designUrl ?? "DesignKit (/designkit)"}) or proceed by clicking "Buka Kanban Task".`,
            'Ask the user to reply "lanjut" or "continue" after clicking. DO NOT call create_tasks until the user chooses and confirms.',
          ],
  prdReadyForTasksSteps: (
    hasDesign?: boolean,
    options?: { hasAttachments?: boolean; authEnforced?: boolean },
  ) => {
    const authTaskRule = options?.authEnforced
      ? [
          "MANDATORY: include a Phase 1 Better Auth setup task (read vibekit://guides/better-auth, install better-auth, configure BETTER_AUTH_SECRET/BETTER_AUTH_URL, generate user/session/account/verification schema, mount /api/auth/[...all], build register/login UI) with out_of_scope banning manual auth/JWT.",
        ]
      : [];
    return hasDesign
      ? [
          `PRD approved and DesignKit pages are ready! Call get_prd, get_structure, and get_task_design (include=["design_md","tokens","motion","references"] if text attachments exist)${options?.hasAttachments ? ", plus get_project_attachments if raw Idea attachment specs/sample data are needed" : ""} first to inspect DESIGN.md, --vk-* tokens, typography, shared_css, pattern_css, motion_stack, and pages[].sections/states.`,
          'Ensure the PRD "architecture" section specifies API contracts. Include a Phase 1 theme/foundation task (you may use feature_key "_foundation" without sub_feature_key) to install motion_stack.packages (gsap + motion + lenis for both the 6 official styles and Mode Bebas + lucide-react for Mode Bebas), read vibekit://designkit/craft-guides/motion, build the 4 StrictMode-safe React primitives (MotionProvider, SplitWordsHeading, RevealCard, RevealSection) in src/components/motion/, configure global CSS (--vk-*, shared_css, motion_css, pattern_css), Google Fonts typography, and shared layout/navigation shell; then slice features vertically (UI with sample data + design_page_key -> API -> UI-to-API integration), keys T-001..',
          ...authTaskRule,
          "Every web UI task must include 1-8 acceptance_criteria covering all page sections, states (empty/loading/error), accessible CRUD modals (focus trap + Esc), SplitWordsHeading for word-by-word heading reveals, RevealCard (whileInView + whileHover) for cards/components, and prefers-reduced-motion per motion_stack.",
          "Follow depends_on and scope rules: UI depends_on theme/foundation; API depends_on DB schema; Integration depends_on both UI and API of the same feature. Non-UI tasks must omit design_page_key. For Mobile (Expo), follow design tokens, structure, and native transitions rather than raw HTML.",
          "Include explicit out_of_scope prohibitions on every feature implementation task matching its parent feature constraints and non_goals.",
          "Call create_tasks (max 100 tasks per call).",
        ]
      : [
          `PRD approved by user! Call get_prd and get_structure${options?.hasAttachments ? " (and get_project_attachments to inspect uploaded Idea files if needed)" : ""}.`,
          ...authTaskRule,
          "Break work into small verifiable tasks using vertical feature slices (UI with sample data -> API -> UI-to-API integration), keys T-001.., 1-8 acceptance_criteria, valid depends_on (UI depends_on theme, API depends_on DB schema, Integration depends_on UI+API; first phase 1 task = project setup, which may use feature_key '_foundation' without sub_feature_key; non-UI tasks omit design_page_key; Mobile Expo follows design tokens/structure).",
          "Include explicit out_of_scope prohibitions on every feature implementation task matching its parent feature constraints and non_goals.",
          "Call create_tasks (max 100 tasks per call).",
        ];
  },
  prdCompleteWithDoneDesignSteps: (prdUrl, designUrl) => [
    `All 7 PRD sections and DesignKit pages (${designUrl}) are ready! Tell the user to review the PRD at ${prdUrl}, then click "Buka Kanban Task".`,
    'Ask the user to reply "lanjut" or "continue" after clicking. DO NOT call create_tasks until the user approves the PRD.',
  ],
  designInProgressBeforeTasksSteps: (design, designUrl) => [
    `DesignKit is currently in progress (status: ${design.status}, ${design.approved_pages}/${design.total_pages} pages approved). Recommend finishing the design at ${designUrl} with MCP \`designkit\` before calling create_tasks, or ask the user if they want to skip straight to tasks.`,
  ],
  designChangedSteps: (changedCount, projectId, designUrl) => [
    `Notice: ${changedCount} task(s) are marked "Desain berubah" because linked DesignKit pages (${designUrl}) were revised after work started. Call list_tasks and get_task_design for project_id "${projectId}", inform the user, and offer to create UI update tasks (create_tasks mode: append).`,
  ],
  tasksWaitingDesignSteps: (waitingCount, designUrl) => [
    `Note: ${waitingCount} UI task(s) are waiting for design page approval in DesignKit (${designUrl}).`,
  ],
  unlinkedDesignPagesSteps: (pageKeys, projectId) => [
    `Note: DesignKit page(s) have no linked UI tasks yet (${pageKeys.join(", ")}). Call link_tasks_to_design for project_id "${projectId}" or add missing UI tasks via create_tasks (mode: append).`,
  ],
  createTasksNextSteps: (tasksUrl?: string, options?: { executionApproved?: boolean }) =>
    options?.executionApproved
      ? [
          `Tasks saved to the Kanban board (${tasksUrl ?? "the Kanban page (/tasks)"}). Execution is already approved — call get_next_task to continue implementation.`,
        ]
      : [
          `Tasks are ready on the Kanban board! Tell the user to review the tasks at ${tasksUrl ?? "the Kanban page (/tasks)"}, then click "Kerjakan Agent".`,
          'Ask the user to reply "lanjut" or "continue" after clicking "Kerjakan Agent". DO NOT call get_next_task before the user clicks "Kerjakan Agent".',
        ],
  syncNextSteps: ({ projectId, stage, syncState, hasStartedTasks, hasTasks }) => {
    const steps: string[] = [];
    const readTools: string[] = [];
    if (syncState.answersUpdated) readTools.push("get_answers");
    readTools.push("get_structure");
    const tasksExist =
      Boolean(hasTasks) ||
      hasStartedTasks ||
      syncState.tasksNeedsUpdate ||
      stageAtLeast(stage, "tasks");
    if (tasksExist) {
      readTools.push("list_tasks");
    }

    steps.push(
      `Upstream updates detected (${syncState.answersUpdated ? "clarification answers" : "feature structure"}). Call ${readTools.join(", ")} for project_id "${projectId}" to inspect the latest changes.`,
    );

    if (stage === "structure" && syncState.answersUpdated && !syncState.tasksNeedsUpdate && !tasksExist) {
      steps.push(
        "Update the feature structure via save_structure if no tasks exist yet, then ask the user to review on /map.",
      );
      return steps;
    }

    if (syncState.answersUpdated || syncState.structureNeedsUpdate) {
      if (tasksExist) {
        steps.push(
          "Because this project already has tasks, Structure cannot be overwritten via save_structure. If the latest answers add or change core features, ask the user to update Structure on the dashboard (/map) while keeping existing task feature keys.",
        );
      } else {
        steps.push(
          "If the updated answers add or change features/flows, update the feature structure first via save_structure.",
        );
      }
    }

    if (syncState.prdNeedsUpdate || syncState.answersUpdated || syncState.structureUpdated) {
      steps.push(
        "Update affected PRD sections (e.g. requirements, core_features, user_flow, database_schema) using save_prd_section.",
      );
    }

    if (syncState.tasksNeedsUpdate || syncState.uncoveredFeatures.length > 0) {
      const uncoveredNote =
        syncState.uncoveredFeatures.length > 0
          ? ` Features without tasks yet: ${syncState.uncoveredFeatures.join(", ")}.`
          : "";
      const modeGuidance = hasStartedTasks
        ? 'Some tasks are already in_progress or done: you MUST use create_tasks with mode "append" and sequential T-xxx keys so completed progress is preserved.'
        : 'No tasks have started yet: use create_tasks (mode "append" to add tasks for new features, or "replace" if replanning todo tasks).';
      steps.push(`${modeGuidance}${uncoveredNote}`);
    }

    steps.push(
      "Complete all needed Structure, PRD, and task updates before calling get_project_status again to resume the active stage.",
    );
    return steps;
  },
  startImplementationSteps: (projectId: string) => [
    `If this session has not read the full PRD yet, call get_prd once at the start for project_id "${projectId}" to review architecture, database schema, and user flow; for subsequent tasks rely on context.relevant_prd (or call get_prd with a section filter when full detail is needed).`,
    `Call get_next_task with project_id "${projectId}" and continue implementation until all tasks are complete.`,
  ],
  waitingDesignSteps: (waitingPages, designUrl) => [
    `Ask the user to approve the design pages (${waitingPages.join(", ")}) in DesignKit (${designUrl}) so UI tasks can start. No other tasks are currently available.`,
  ],
  implementationLoopSteps: () => [
    "Work ONLY on the claimed task following context.tech_stack, context.relevant_prd, and context.rules (call get_prd with section filter if full detail is needed).",
    "Run project checks (build/lint/test) and verify every acceptance criterion.",
    "Call complete_task (summary + files_changed) on success, or fail_task with a clear reason if blocked.",
    "Call get_next_task again until task=null (all_done).",
  ],
  implementationRules: [
    "Do not modify files outside the task scope.",
    "Never store secrets or API keys in code or the repository.",
    "Make small, clear commits after completing each task.",
    "Only pick the simplest assumption for minor internal details (e.g. local variable naming). If requirements are ambiguous on business logic, data schema, permissions, or risk violating task.out_of_scope / context.feature_boundaries, DO NOT guess — stop via fail_task(retryable=false) with specific questions for the user.",
  ],
  noNextTaskSteps: (reason) => {
    switch (reason) {
      case "all_done":
        return [
          "All tasks are complete! Inform the user that the project is finished.",
        ];
      case "no_tasks":
        return [
          "No tasks exist on this project yet. Call create_tasks first to generate the task list.",
        ];
      case "waiting_in_progress":
        return [
          "Other tasks are currently in progress by another agent. Wait until they finish or inspect with list_tasks.",
        ];
      case "blocked":
        return [
          "Remaining tasks are blocked by failed dependencies (retryable=false or max retry attempts reached). Explain the blocker to the user for guidance.",
        ];
    }
  },
  completeTaskNextSteps: (allDone) =>
    allDone
      ? [
          "All tasks are done! Share a final summary of the completed work with the user.",
        ]
      : [
          "Call get_next_task to claim the next task.",
          ...EN_INSTRUCTIONS.implementationLoopSteps(),
        ],
  failTaskNextSteps: (retryable) =>
    retryable
      ? ["Call get_next_task to continue with another available task."]
      : [
          "This task needs user input (retryable=false). Explain the blocker to the user, then call get_next_task if other independent tasks exist.",
        ],
  doneSteps: () => [
    "All tasks are complete! Inform the user that the project is finished and ready for review on the dashboard.",
  ],
};
