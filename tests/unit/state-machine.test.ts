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

  it("blocks save_prd_section when still in idea or questions stage", () => {
    const res = assertAllowedStageForTool("questions", "save_prd_section");
    expect(res.allowed).toBe(false);
    if (!res.allowed) {
      expect(res.code).toBe("FORBIDDEN_STAGE");
    }
  });

  it("blocks create_tasks before PRD stage", () => {
    const res = assertAllowedStageForTool("structure", "create_tasks");
    expect(res.allowed).toBe(false);
  });

  it("blocks get_next_task before tasks exist", () => {
    const res = assertAllowedStageForTool("prd", "get_next_task");
    expect(res.allowed).toBe(false);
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
    expect(deriveStageAfterTaskChange("done", ["done", "failed"])).toBe("implementation");
    expect(deriveStageAfterTaskChange("done", [])).toBe("tasks");
    expect(deriveStageAfterTaskChange("prd", [])).toBe("prd");
    expect(deriveStageAfterTaskChange("implementation", ["todo", "done"])).toBe(
      "implementation",
    );
  });
});

