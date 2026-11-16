import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_STARTER_TEMPLATES } from "@/db/repositories/templates-repo";

const {
  getProjectForUserMock,
  listQuestionsWithAnswersMock,
  listPrdForProjectMock,
  getTaskCountsMapMock,
  getProjectStructureMock,
} = vi.hoisted(() => ({
  getProjectForUserMock: vi.fn(),
  listQuestionsWithAnswersMock: vi.fn(),
  listPrdForProjectMock: vi.fn(),
  getTaskCountsMapMock: vi.fn(),
  getProjectStructureMock: vi.fn(),
}));

vi.mock("@/db/repositories/projects-repo", () => ({
  getProjectForUser: getProjectForUserMock,
}));

vi.mock("@/db/repositories/questions-repo", () => ({
  listQuestionsWithAnswers: listQuestionsWithAnswersMock,
}));

vi.mock("@/db/repositories/prd-repo", () => ({
  listPrdForProject: listPrdForProjectMock,
}));

vi.mock("@/db/repositories/tasks-repo", () => ({
  getTaskCountsMap: getTaskCountsMapMock,
}));

vi.mock("@/db/repositories/features-repo", () => ({
  getProjectStructure: getProjectStructureMock,
}));

describe("Starter templates catalog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("contains the 3 default starter templates from PRD §21 & §23-E", () => {
    const slugs = DEFAULT_STARTER_TEMPLATES.map((t) => t.slug);
    expect(slugs).toEqual([
      "nextjs-fullstack",
      "expo-mobile",
      "monorepo-express-tanstack",
    ]);
    for (const tpl of DEFAULT_STARTER_TEMPLATES) {
      expect(tpl.isFree).toBe(true);
      expect(tpl.stack.items.length).toBeGreaterThanOrEqual(3);
      expect(tpl.repoUrl).toMatch(/^https:\/\//);
    }
  });

  it("exposes template_detail (stack and repo_url) in get_project_status and get_structure", async () => {
    const projectId = "11111111-1111-4111-8111-111111111111";
    const mockProject = {
      id: projectId,
      userId: "user-1",
      title: "Kasir Next",
      idea: "Program kasir dengan template Next.js",
      language: "id",
      stage: "prd" as const,
      templateSlug: "nextjs-fullstack",
      summary: "Ringkasan struktur",
      answersSubmittedAt: new Date(),
    };

    getProjectForUserMock.mockResolvedValue(mockProject);
    listQuestionsWithAnswersMock.mockResolvedValue({ project: mockProject, items: [] });
    listPrdForProjectMock.mockResolvedValue({
      project: mockProject,
      sections: [],
      revisions: [],
      completeness: { done: [], missing: ["overview"] },
    });
    getTaskCountsMapMock.mockResolvedValue(new Map());
    getProjectStructureMock.mockResolvedValue({
      project: mockProject,
      summary: "Ringkasan struktur",
      features: [],
    });

    const { getProjectStatusTool } = await import("@/mcp/tools/get-project-status");
    const { getStructureTool } = await import("@/mcp/tools/get-structure");

    const ctx = {
      auth: { tokenId: "t-1", userId: "user-1", scopedProjectId: null },
      appBaseUrl: "http://localhost:3000",
      deps: {
        authenticate: vi.fn(),
        listProjects: vi.fn(),
      },
    };

    const statusRes = await getProjectStatusTool.execute({ project_id: projectId }, ctx);
    const statusData = (statusRes.structuredContent as { data?: Record<string, unknown> })?.data;
    expect(statusData?.template).toBe("nextjs-fullstack");
    expect(statusData?.template_detail).toEqual({
      slug: "nextjs-fullstack",
      name: "Starter Next.js",
      stack: DEFAULT_STARTER_TEMPLATES[0]!.stack,
      repo_url: DEFAULT_STARTER_TEMPLATES[0]!.repoUrl,
    });

    const structRes = await getStructureTool.execute({ project_id: projectId }, ctx);
    const structData = (structRes.structuredContent as { data?: Record<string, unknown> })?.data;
    expect(structData?.template_detail).toEqual({
      slug: "nextjs-fullstack",
      name: "Starter Next.js",
      stack: DEFAULT_STARTER_TEMPLATES[0]!.stack,
      repo_url: DEFAULT_STARTER_TEMPLATES[0]!.repoUrl,
    });
  });
});

