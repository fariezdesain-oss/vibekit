import { describe, expect, it } from "vitest";
import { renderAgentRules } from "@/lib/agent-rules";

describe("Agent rules generator", () => {
  it("renders AGENTS.md, CLAUDE.md, and GEMINI.md with project_id and title", () => {
    const resAgents = renderAgentRules({
      projectId: "11111111-1111-4111-8111-111111111111",
      projectTitle: "Kasir Sederhana",
      format: "agents",
    });
    expect(resAgents.filename).toBe("AGENTS.md");
    expect(resAgents.content).toContain("Kasir Sederhana");
    expect(resAgents.content).toContain("11111111-1111-4111-8111-111111111111");
    expect(resAgents.content).toContain(".vibekit/project.json");
    expect(resAgents.content).toContain("get_project_status");

    expect(
      renderAgentRules({
        projectId: "11111111-1111-4111-8111-111111111111",
        projectTitle: "Kasir Sederhana",
        format: "claude",
      }).filename,
    ).toBe("CLAUDE.md");

    expect(
      renderAgentRules({
        projectId: "11111111-1111-4111-8111-111111111111",
        projectTitle: "Kasir Sederhana",
        format: "gemini",
      }).filename,
    ).toBe("GEMINI.md");
  });
});

