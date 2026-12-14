import { describe, expect, it } from "vitest";
import {
  getCompleteTaskNextSteps,
  getCreateTasksNextSteps,
  getFailTaskNextSteps,
  getImplementationRules,
  getNoNextTaskSteps,
  getPrdSectionNextSteps,
  getSaveStructureNextSteps,
  getStartProjectSteps,
  getStatusNextSteps,
} from "@/mcp/instructions";

describe("MCP instruction templates", () => {
  it("returns expanded creative clarification instructions after start_project", () => {
    const steps = getStartProjectSteps({
      language: "id",
      projectId: "proj-123",
    });
    const joined = steps.join("\n");
    expect(joined).toContain(".vibekit/project.json");
    expect(joined).toContain("proj-123");
    expect(joined).toContain("save_questions");
    expect(joined).toContain("6-8 pertanyaan");
    expect(joined).toContain("Non-Goals");
    expect(joined).toContain("alur kerja");
    expect(joined).toContain("catatan");
    expect(joined).toContain("30 opsi");
    expect(joined).toContain("{ label, description }");
    expect(joined).toContain("tooltip");
    expect(joined).toContain("platforms, storage_mode, dan template_slug");
    expect(joined).not.toContain("max_select: 3");

    const enJoined = getStartProjectSteps({
      language: "en",
      projectId: "proj-123",
    }).join("\n");
    expect(enJoined).toContain("6-8");
    expect(enJoined).toContain("Non-Goals");
    expect(enJoined.toLowerCase()).toContain("workflow");
    expect(enJoined).toContain("30 options");
    expect(enJoined).toContain("{ label, description }");
    expect(enJoined).toContain("tooltip");
    expect(enJoined).toContain("platforms, storage_mode, and template_slug");
    expect(enJoined).not.toContain("max_select: 3");
  });

  it("maps get_project_status stage to exact next steps from §10.6", () => {
    expect(
      getStatusNextSteps({
        language: "id",
        projectId: "p1",
        stage: "questions",
        hasQuestions: false,
        answersSubmitted: false,
        prdMissing: [],
      }).join(" "),
    ).toContain("save_questions");

    expect(
      getStatusNextSteps({
        language: "id",
        projectId: "p1",
        stage: "questions",
        hasQuestions: true,
        answersSubmitted: false,
        prdMissing: [],
      }).join(" "),
    ).toContain("JANGAN");

    expect(
      getStatusNextSteps({
        language: "id",
        projectId: "p1",
        stage: "questions",
        hasQuestions: true,
        answersSubmitted: true,
        prdMissing: [],
      }).join(" "),
    ).toContain("get_answers");

    const structureWaitingSteps = getStatusNextSteps({
      language: "id",
      projectId: "p1",
      stage: "structure",
      hasQuestions: true,
      answersSubmitted: true,
      structureApproved: false,
      prdMissing: ["overview"],
    }).join(" ");
    expect(structureWaitingSteps).toContain("Lanjut ke PRD");

    expect(
      getStatusNextSteps({
        language: "id",
        projectId: "p1",
        stage: "prd",
        hasQuestions: true,
        answersSubmitted: true,
        structureApproved: true,
        prdMissing: ["architecture", "tech_stack"],
      }).join(" "),
    ).toContain("architecture");

    const prdWaitingApproval = getStatusNextSteps({
      language: "id",
      projectId: "p1",
      stage: "prd",
      hasQuestions: true,
      answersSubmitted: true,
      structureApproved: true,
      prdApproved: false,
      prdMissing: [],
    }).join(" ");
    expect(prdWaitingApproval).toContain("Buka Kanban Task");
    expect(prdWaitingApproval).toContain("JANGAN memanggil create_tasks");

    expect(
      getStatusNextSteps({
        language: "id",
        projectId: "p1",
        stage: "prd",
        hasQuestions: true,
        answersSubmitted: true,
        structureApproved: true,
        prdApproved: true,
        prdMissing: [],
      }).join(" "),
    ).toContain("create_tasks");

    const tasksWaitingApproval = getStatusNextSteps({
      language: "id",
      projectId: "p1",
      stage: "tasks",
      hasQuestions: true,
      answersSubmitted: true,
      executionApproved: false,
      prdMissing: [],
    }).join(" ");
    expect(tasksWaitingApproval).toContain("Kerjakan Agent");
    expect(tasksWaitingApproval).toContain("JANGAN memanggil get_next_task");

    const tasksApproved = getStatusNextSteps({
      language: "id",
      projectId: "p1",
      stage: "tasks",
      hasQuestions: true,
      answersSubmitted: true,
      executionApproved: true,
      prdMissing: [],
    }).join(" ");
    expect(tasksApproved).toContain("get_prd");
    expect(tasksApproved).toContain("get_next_task");
    expect(tasksApproved).toContain("context.relevant_prd");

    const implSteps = getStatusNextSteps({
      language: "id",
      projectId: "p1",
      stage: "implementation",
      hasQuestions: true,
      answersSubmitted: true,
      prdMissing: [],
    }).join(" ");
    expect(implSteps).toContain("get_prd");
    expect(implSteps).toContain("get_next_task");
  });

  it("pauses agent for user confirmation after save_structure, 7th PRD section, and create_tasks", () => {
    const afterStruct = getSaveStructureNextSteps("id").join(" ");
    expect(afterStruct).toContain("Lanjut ke PRD");
    expect(afterStruct).toContain("JANGAN");

    const afterPrdDone = getPrdSectionNextSteps("id", []).join(" ");
    expect(afterPrdDone).toContain("Buka Kanban Task");
    expect(afterPrdDone).toContain("JANGAN");

    const afterTasks = getCreateTasksNextSteps("id").join(" ");
    expect(afterTasks).toContain("Kerjakan Agent");
    expect(afterTasks).toContain("JANGAN");
  });

  it("provides standard implementation rules for get_next_task context", () => {
    const rules = getImplementationRules("id");
    expect(rules).toHaveLength(4);
    expect(rules[0]).toContain("Jangan mengubah file di luar lingkup task");
  });

  it("prioritizes syncing PRD and tasks when upstream updates or uncovered features exist", () => {
    const stepsStarted = getStatusNextSteps({
      language: "id",
      projectId: "p1",
      stage: "implementation",
      hasQuestions: true,
      answersSubmitted: true,
      prdMissing: [],
      hasStartedTasks: true,
      syncState: {
        needsSync: true,
        answersUpdated: true,
        structureUpdated: false,
        structureNeedsUpdate: true,
        prdNeedsUpdate: true,
        tasksNeedsUpdate: true,
        uncoveredFeatures: ["fitur-diskon"],
      },
    }).join("\n");

    expect(stepsStarted).toContain("get_answers");
    expect(stepsStarted).toContain("get_structure");
    expect(stepsStarted).toContain("/map");
    expect(stepsStarted).toContain("save_prd_section");
    expect(stepsStarted).toContain("append");
    expect(stepsStarted).toContain("fitur-diskon");
    expect(stepsStarted).not.toContain("Panggil get_next_task");

    const afterStructApproved = getSaveStructureNextSteps("id", "/map", {
      structureApproved: true,
    }).join(" ");
    expect(afterStructApproved).toContain("save_prd_section");
    expect(afterStructApproved).not.toContain("JANGAN");

    const afterPrdApproved = getPrdSectionNextSteps("id", [], "/prd", "/dk", {
      prdApproved: true,
    }).join(" ");
    expect(afterPrdApproved).not.toContain("JANGAN memanggil create_tasks");

    const afterTasksExecApproved = getCreateTasksNextSteps("id", "/tasks", {
      executionApproved: true,
    }).join(" ");
    expect(afterTasksExecApproved).toContain("get_next_task");
    expect(afterTasksExecApproved).not.toContain("JANGAN memanggil get_next_task");
    expect(getNoNextTaskSteps("id", "no_tasks").join(" ")).toContain("create_tasks");
    expect(getNoNextTaskSteps("en", "no_tasks").join(" ")).toContain("create_tasks");
  });

  it("localizes status, empty next-task, complete_task, and fail_task nextSteps for en and id", () => {
    const enAnswered = getStatusNextSteps({
      language: "en",
      projectId: "p1",
      stage: "questions",
      hasQuestions: true,
      answersSubmitted: true,
      prdMissing: [],
    }).join(" ");
    expect(enAnswered).toContain("Call get_answers");
    expect(enAnswered).not.toContain("Panggil");

    expect(getNoNextTaskSteps("en", "all_done").join(" ")).toContain("All tasks are complete");
    expect(getNoNextTaskSteps("en", "waiting_in_progress").join(" ")).toContain("list_tasks");
    expect(getNoNextTaskSteps("en", "blocked").join(" ")).toContain("retryable=false");
    expect(getNoNextTaskSteps("id", "all_done").join(" ")).toContain("Semua task");

    expect(getCompleteTaskNextSteps("en", true).join(" ")).toContain("All tasks are done");
    expect(getCompleteTaskNextSteps("en", false).join(" ")).toContain("Call get_next_task");
    expect(getCompleteTaskNextSteps("id", false).join(" ")).toContain("Panggil get_next_task");

    expect(getFailTaskNextSteps("en", true).join(" ")).toContain("Call get_next_task");
    expect(getFailTaskNextSteps("en", false).join(" ")).toContain("retryable=false");
    expect(getFailTaskNextSteps("id", true).join(" ")).toContain("Panggil get_next_task");
  });

  it("includes DesignKit workflow choice, design_stale warning, and vertical-slice instructions when design context is passed", () => {
    const prdOfferDesign = getStatusNextSteps({
      language: "id",
      projectId: "p1",
      stage: "prd",
      hasQuestions: true,
      answersSubmitted: true,
      structureApproved: true,
      prdApproved: false,
      prdMissing: [],
      design: null,
      designUrl: "http://localhost:3000/designkit/p/p1",
    }).join(" ");
    expect(prdOfferDesign).toContain("DesignKit");
    expect(prdOfferDesign).toContain("Buka Kanban Task");
    expect(prdOfferDesign).toContain("JANGAN memanggil create_tasks");

    const prdWithDesignDone = getStatusNextSteps({
      language: "id",
      projectId: "p1",
      stage: "prd",
      hasQuestions: true,
      answersSubmitted: true,
      structureApproved: true,
      prdApproved: true,
      prdMissing: [],
      design: {
        status: "done",
        approved_pages: 4,
        total_pages: 4,
      },
    }).join(" ");
    expect(prdWithDesignDone).toContain("get_task_design");
    expect(prdWithDesignDone).toContain("design_page_key");
    expect(prdWithDesignDone).toContain("create_tasks");

    const designChangedSteps = getStatusNextSteps({
      language: "id",
      projectId: "p1",
      stage: "implementation",
      hasQuestions: true,
      answersSubmitted: true,
      prdMissing: [],
      tasksDesignChanged: 2,
      tasksWaitingDesign: 1,
      designUrl: "http://localhost:3000/designkit/p/p1",
    }).join(" ");
    expect(designChangedSteps).toContain("Desain berubah");
    expect(designChangedSteps).toContain("get_task_design");
    expect(designChangedSteps).toContain("DesignKit");

    const enWithDesignDone = getStatusNextSteps({
      language: "en",
      projectId: "p1",
      stage: "prd",
      hasQuestions: true,
      answersSubmitted: true,
      structureApproved: true,
      prdApproved: true,
      prdMissing: [],
      design: {
        status: "done",
        approved_pages: 3,
        total_pages: 3,
      },
    }).join(" ");
    expect(enWithDesignDone).toContain("get_task_design");
    expect(enWithDesignDone).toContain("design_page_key");

    const prdApprovedWhileDesignBuilding = getStatusNextSteps({
      language: "id",
      projectId: "p1",
      stage: "prd",
      hasQuestions: true,
      answersSubmitted: true,
      structureApproved: true,
      prdApproved: true,
      prdMissing: [],
      design: {
        status: "building",
        approved_pages: 1,
        total_pages: 3,
      },
    }).join(" ");
    expect(prdApprovedWhileDesignBuilding).toContain("get_prd");
    expect(prdApprovedWhileDesignBuilding).toContain("get_structure");
    expect(prdApprovedWhileDesignBuilding).toContain("get_task_design");
    expect(prdApprovedWhileDesignBuilding).toContain("design_page_key");
    expect(prdApprovedWhileDesignBuilding).toContain("create_tasks");
  });

  it("handles done design before PRD approval, unlinked design pages, custom designUrl in save_prd_section, and full task rules (§13.4-13.5)", () => {
    const idDoneDesignWaitPrd = getStatusNextSteps({
      language: "id",
      projectId: "p1",
      stage: "prd",
      hasQuestions: true,
      answersSubmitted: true,
      structureApproved: true,
      prdApproved: false,
      prdMissing: [],
      design: {
        status: "done",
        approved_pages: 3,
        total_pages: 3,
      },
      designUrl: "http://localhost:3000/designkit/p/p1",
    }).join(" ");
    expect(idDoneDesignWaitPrd).toContain("Buka Kanban Task");
    expect(idDoneDesignWaitPrd).toContain("JANGAN memanggil create_tasks");
    expect(idDoneDesignWaitPrd).not.toContain("Tanyakan apakah user ingin merancang tampilan di DesignKit dulu");

    const enDoneDesignWaitPrd = getStatusNextSteps({
      language: "en",
      projectId: "p1",
      stage: "prd",
      hasQuestions: true,
      answersSubmitted: true,
      structureApproved: true,
      prdApproved: false,
      prdMissing: [],
      design: {
        status: "done",
        approved_pages: 3,
        total_pages: 3,
      },
      designUrl: "http://localhost:3000/designkit/p/p1",
    }).join(" ");
    expect(enDoneDesignWaitPrd).toContain("Buka Kanban Task");
    expect(enDoneDesignWaitPrd).not.toContain("Ask if the user wants to design the UI in DesignKit first");

    const unlinkedAlert = getStatusNextSteps({
      language: "id",
      projectId: "p1",
      stage: "tasks",
      hasQuestions: true,
      answersSubmitted: true,
      executionApproved: true,
      prdMissing: [],
      design: {
        status: "done",
        approved_pages: 3,
        total_pages: 3,
      },
      unlinkedDesignPages: ["kasir", "laporan"],
    }).join(" ");
    expect(unlinkedAlert).toContain("link_tasks_to_design");
    expect(unlinkedAlert).toContain("kasir");
    expect(unlinkedAlert).toContain("laporan");
    expect(unlinkedAlert).toContain("append");

    const noFalsePositiveUnlinked = getStatusNextSteps({
      language: "en",
      projectId: "p1",
      stage: "tasks",
      hasQuestions: true,
      answersSubmitted: true,
      executionApproved: true,
      prdMissing: [],
      design: {
        status: "done",
        approved_pages: 3,
        total_pages: 3,
      },
      unlinkedDesignPages: [],
    }).join(" ");
    expect(noFalsePositiveUnlinked).not.toContain("link_tasks_to_design");

    const prdSectionCustomDesignUrl = (
      getPrdSectionNextSteps as (
        lang: string | undefined,
        missing: string[],
        prdUrl?: string,
        designUrl?: string,
      ) => string[]
    )("id", [], "/app/p/1/prd", "/designkit/p/1").join(" ");
    expect(prdSectionCustomDesignUrl).toContain("/designkit/p/1");

    const fullTaskRulesId = getStatusNextSteps({
      language: "id",
      projectId: "p1",
      stage: "prd",
      hasQuestions: true,
      answersSubmitted: true,
      structureApproved: true,
      prdApproved: true,
      prdMissing: [],
      design: { status: "done", approved_pages: 3, total_pages: 3 },
    }).join(" ");
    expect(fullTaskRulesId).toContain("non-UI");
    expect(fullTaskRulesId).toContain("Expo");
    expect(fullTaskRulesId).toContain("depends_on");

    const fullTaskRulesEn = getStatusNextSteps({
      language: "en",
      projectId: "p1",
      stage: "prd",
      hasQuestions: true,
      answersSubmitted: true,
      structureApproved: true,
      prdApproved: true,
      prdMissing: [],
      design: { status: "done", approved_pages: 3, total_pages: 3 },
    }).join(" ");
    expect(fullTaskRulesEn.toLowerCase()).toContain("non-ui");
    expect(fullTaskRulesEn).toContain("Expo");
    expect(fullTaskRulesEn).toContain("depends_on");
  });
});

