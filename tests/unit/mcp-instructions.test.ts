import { describe, expect, it } from "vitest";
import {
  getImplementationRules,
  getStartProjectSteps,
  getStatusNextSteps,
} from "@/mcp/instructions";

describe("MCP instruction templates", () => {
  it("returns standard Indonesian instructions after start_project", () => {
    const steps = getStartProjectSteps({
      language: "id",
      projectId: "proj-123",
    });
    const joined = steps.join("\n");
    expect(joined).toContain(".vibekit/project.json");
    expect(joined).toContain("proj-123");
    expect(joined).toContain("save_questions");
    expect(joined).toContain("5 topik");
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

    expect(
      getStatusNextSteps({
        language: "id",
        projectId: "p1",
        stage: "prd",
        hasQuestions: true,
        answersSubmitted: true,
        prdMissing: ["architecture", "tech_stack"],
      }).join(" "),
    ).toContain("architecture");

    expect(
      getStatusNextSteps({
        language: "id",
        projectId: "p1",
        stage: "prd",
        hasQuestions: true,
        answersSubmitted: true,
        prdMissing: [],
      }).join(" "),
    ).toContain("create_tasks");

    expect(
      getStatusNextSteps({
        language: "id",
        projectId: "p1",
        stage: "implementation",
        hasQuestions: true,
        answersSubmitted: true,
        prdMissing: [],
      }).join(" "),
    ).toContain("get_next_task");
  });

  it("provides standard implementation rules for get_next_task context", () => {
    const rules = getImplementationRules("id");
    expect(rules).toHaveLength(4);
    expect(rules[0]).toContain("Jangan mengubah file di luar lingkup task");
  });
});

