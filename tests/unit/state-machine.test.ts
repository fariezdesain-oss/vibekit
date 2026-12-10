import { describe, expect, it } from "vitest";
import {
  assertAllowedStageForTool,
  deriveProjectTitle,
  deriveStageAfterTaskChange,
  PROJECT_STAGES,
} from "@/core/state-machine";

describe("Project state machine", () => {
  it("defines the 7 ordered project stages from PRD §7.1", () => {
    expect(PROJECT_STAGES).toEqual([
      "idea",
      "questions",
      "structure",
      "prd",
      "tasks",
      "implementation",
      "done",
    ]);
  });

  it("blocks save_structure before answers are submitted", () => {
    const res = assertAllowedStageForTool("questions", "save_structure", {
      answersSubmitted: false,
    });
    expect(res.allowed).toBe(false);
    if (!res.allowed) {
      expect(res.code).toBe("FORBIDDEN_STAGE");
      expect(res.fix).toContain("Bikin Struktur");
    }
  });

  it("allows save_structure once answers are submitted", () => {
    const res = assertAllowedStageForTool("questions", "save_structure", {
      answersSubmitted: true,
    });
    expect(res.allowed).toBe(true);
  });

  it("blocks save_prd_section when still in idea, questions, or unapproved structure stage", () => {
    expect(assertAllowedStageForTool("questions", "save_prd_section").allowed).toBe(
      false,
    );

    const blockedStructure = assertAllowedStageForTool(
      "structure",
      "save_prd_section",
      { structureApproved: false },
    );
    expect(blockedStructure.allowed).toBe(false);
    if (!blockedStructure.allowed) {
      expect(blockedStructure.code).toBe("FORBIDDEN_STAGE");
      expect(blockedStructure.fix).toContain("Lanjut ke PRD");
    }

    expect(
      assertAllowedStageForTool("structure", "save_prd_section", {
        structureApproved: true,
      }).allowed,
    ).toBe(true);
    expect(assertAllowedStageForTool("prd", "save_prd_section").allowed).toBe(true);
  });

  it("blocks create_tasks before PRD stage or before prdApproved", () => {
    expect(assertAllowedStageForTool("structure", "create_tasks").allowed).toBe(
      false,
    );

    const blockedPrd = assertAllowedStageForTool("prd", "create_tasks", {
      prdApproved: false,
    });
    expect(blockedPrd.allowed).toBe(false);
    if (!blockedPrd.allowed) {
      expect(blockedPrd.code).toBe("FORBIDDEN_STAGE");
      expect(blockedPrd.fix).toContain("Buka Kanban Task");
    }

    expect(
      assertAllowedStageForTool("prd", "create_tasks", {
        prdApproved: true,
      }).allowed,
    ).toBe(true);
  });

  it("blocks get_next_task before tasks stage or before executionApproved", () => {
    expect(assertAllowedStageForTool("prd", "get_next_task").allowed).toBe(false);

    const blockedTasks = assertAllowedStageForTool("tasks", "get_next_task", {
      executionApproved: false,
    });
    expect(blockedTasks.allowed).toBe(false);
    if (!blockedTasks.allowed) {
      expect(blockedTasks.code).toBe("FORBIDDEN_STAGE");
      expect(blockedTasks.fix).toContain("Kerjakan Agent");
    }

    expect(
      assertAllowedStageForTool("tasks", "get_next_task", {
        executionApproved: true,
      }).allowed,
    ).toBe(true);
    expect(
      assertAllowedStageForTool("implementation", "get_next_task", {
        executionApproved: false,
      }).allowed,
    ).toBe(true);

    expect(
      assertAllowedStageForTool("tasks", "complete_task", {
        executionApproved: false,
      }).allowed,
    ).toBe(false);
    expect(
      assertAllowedStageForTool("tasks", "fail_task", {
        executionApproved: false,
      }).allowed,
    ).toBe(false);
    expect(
      assertAllowedStageForTool("tasks", "complete_task", {
        executionApproved: true,
      }).allowed,
    ).toBe(true);
    expect(
      assertAllowedStageForTool("implementation", "fail_task", {
        executionApproved: false,
      }).allowed,
    ).toBe(true);
  });

  it("allows get_project_status and list_tasks at any stage", () => {
    for (const stage of PROJECT_STAGES) {
      expect(assertAllowedStageForTool(stage, "get_project_status").allowed).toBe(true);
      expect(assertAllowedStageForTool(stage, "list_tasks").allowed).toBe(true);
    }
  });

  it("derives automatic project title from first 60 characters of idea", () => {
    const longIdea =
      "Aplikasi kasir sederhana untuk warung kelontong dengan stok otomatis dan cetak struk thermal";
    const title = deriveProjectTitle("", longIdea);
    expect(title.length).toBeLessThanOrEqual(60);
    expect(title).toBe(longIdea.slice(0, 60).trim());
    expect(deriveProjectTitle("Kasir Ku", longIdea)).toBe("Kasir Ku");
  });

  it("derives project stage transitions cleanly after manual task status changes", () => {
    expect(deriveStageAfterTaskChange("implementation", ["done", "done"])).toBe("done");
    expect(deriveStageAfterTaskChange("tasks", ["done"])).toBe("done");
    expect(deriveStageAfterTaskChange("done", ["done", "todo"])).toBe("implementation");
    expect(
      deriveStageAfterTaskChange("done", ["done", "todo"], {
        executionApproved: false,
      }),
    ).toBe("tasks");
    expect(deriveStageAfterTaskChange("done", ["done", "failed"])).toBe("implementation");
    expect(deriveStageAfterTaskChange("done", [])).toBe("tasks");
    expect(deriveStageAfterTaskChange("implementation", [])).toBe("tasks");
    expect(deriveStageAfterTaskChange("prd", [])).toBe("prd");
    expect(deriveStageAfterTaskChange("implementation", ["todo", "done"])).toBe(
      "implementation",
    );
  });

  it("allows save_prd_section and create_tasks on done stage for upstream sync reopening", () => {
    expect(
      assertAllowedStageForTool("done", "save_prd_section", {
        structureApproved: true,
      }).allowed,
    ).toBe(true);

    expect(
      assertAllowedStageForTool("done", "create_tasks", {
        prdApproved: true,
      }).allowed,
    ).toBe(true);
    expect(
      assertAllowedStageForTool("done", "complete_task", {
        executionApproved: true,
      }).allowed,
    ).toBe(true);
    expect(
      assertAllowedStageForTool("done", "fail_task", {
        executionApproved: true,
      }).allowed,
    ).toBe(true);
  });

  it("fails closed for unknown tool names in assertAllowedStageForTool", () => {
    expect(assertAllowedStageForTool("prd", "create_tasks").allowed).toBe(false);
    expect(assertAllowedStageForTool("tasks", "get_next_task").allowed).toBe(false);
    expect(assertAllowedStageForTool("tasks", "complete_task").allowed).toBe(false);
    expect(assertAllowedStageForTool("tasks", "fail_task").allowed).toBe(false);
    const res = assertAllowedStageForTool("implementation", "unknown_tool_xyz");
    expect(res.allowed).toBe(false);
    if (!res.allowed) {
      expect(res.code).toBe("FORBIDDEN_STAGE");
    }
  });
});

