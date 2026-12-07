import { describe, expect, it } from "vitest";
import { detectProjectAuthPolicy } from "@/core/auth-policy";
import {
  buildConnectStarterPrompt,
  renderAgentRules,
  renderStarterAgentRules,
  resolveInitialConnectProjectId,
} from "@/lib/agent-rules";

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

  it("renders new-project starter rules without locking to an old project_id", () => {
    const starter = renderStarterAgentRules("agents");
    expect(starter.filename).toBe("AGENTS.md");
    expect(starter.content).toContain("start_project");
    expect(starter.content).toContain(".vibekit/project.json");
    expect(starter.content).toContain("get_project_status");
    expect(renderStarterAgentRules("claude").filename).toBe("CLAUDE.md");
    expect(renderStarterAgentRules("gemini").filename).toBe("GEMINI.md");
  });

  it("defaults connect selection to new project unless valid initialProjectId is provided", () => {
    const projects = [
      { id: "p-1", title: "Kasir" },
      { id: "p-2", title: "Inventaris" },
    ];
    expect(resolveInitialConnectProjectId(projects)).toBe("");
    expect(resolveInitialConnectProjectId(projects, "unknown")).toBe("");
    expect(resolveInitialConnectProjectId(projects, "p-2")).toBe("p-2");
  });

  it("builds starter prompt for new project (with or without draft idea) and existing project", () => {
    expect(buildConnectStarterPrompt("")).toContain("start_project");
    expect(buildConnectStarterPrompt("")).toContain("<tulis idemu di sini>");

    const withIdea = buildConnectStarterPrompt("", "Aplikasi booking futsal");
    expect(withIdea).toContain("start_project");
    expect(withIdea).toContain("Aplikasi booking futsal");
    expect(withIdea).not.toContain("<tulis idemu di sini>");

    const existing = buildConnectStarterPrompt("p-1");
    expect(existing).toContain("Lanjutkan project p-1");
    expect(existing).toContain("get_project_status");
  });

  it("includes ## Autentikasi (Better Auth) block only when authPolicy is enforced", () => {
    const authPolicy = detectProjectAuthPolicy({
      idea: "Aplikasi manajemen klinik dengan register dan login dokter maupun admin",
      templateSlug: "nextjs-fullstack",
    });
    const withAuth = renderAgentRules({
      projectId: "11111111-1111-4111-8111-111111111111",
      projectTitle: "Klinik App",
      format: "agents",
      authPolicy,
    });
    expect(withAuth.content).toContain("## Autentikasi (Better Auth)");
    expect(withAuth.content).toContain("vibekit://guides/better-auth");

    const noAuth = renderAgentRules({
      projectId: "11111111-1111-4111-8111-111111111111",
      projectTitle: "Kalkulator HPP",
      format: "agents",
      authPolicy: detectProjectAuthPolicy({
        idea: "Kalkulator HPP dan daftar produk warung lokal",
      }),
    });
    expect(noAuth.content).not.toContain("## Autentikasi (Better Auth)");
  });
});
