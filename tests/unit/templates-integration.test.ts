import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_STARTER_TEMPLATES } from "@/db/repositories/templates-repo";

const {
  getProjectForUserMock,
  countQuestionsForProjectMock,
  getPrdCompletenessForProjectMock,
  getTaskCountsMapMock,
  getProjectStructureMock,
} = vi.hoisted(() => ({
  getProjectForUserMock: vi.fn(),
  countQuestionsForProjectMock: vi.fn(),
  getPrdCompletenessForProjectMock: vi.fn(),
  getTaskCountsMapMock: vi.fn(),
  getProjectStructureMock: vi.fn(),
}));

vi.mock("@/db/repositories/projects-repo", () => ({
  getProjectForUser: getProjectForUserMock,
  createProjectTx: vi.fn(),
}));

vi.mock("@/db/repositories/questions-repo", () => ({
  countQuestionsForProject: countQuestionsForProjectMock,
}));

vi.mock("@/db/repositories/prd-repo", () => ({
  getPrdCompletenessForProject: getPrdCompletenessForProjectMock,
}));

vi.mock("@/db/repositories/tasks-repo", () => ({
  getTaskCountsMap: getTaskCountsMapMock,
  listTaskFeatureKeys: vi.fn().mockResolvedValue([]),
  listTasksForProject: vi.fn().mockResolvedValue({ allTasks: [] }),
}));

vi.mock("@/db/repositories/design-projects-repo", () => ({
  getDesignProjectSummaryForUser: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/db/repositories/features-repo", () => ({
  getProjectStructure: getProjectStructureMock,
  listParentFeatureKeys: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/db/repositories/events-repo", () => ({
  getLatestSyncEventIds: vi.fn().mockResolvedValue({
    answersSubmittedId: 0,
    structureSavedId: 0,
    prdUpdatedId: 0,
    tasksCreatedId: 0,
  }),
}));

describe("Starter templates catalog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("contains expanded varied starter templates including desktop SQLite and mix monorepos", () => {
    const slugs = DEFAULT_STARTER_TEMPLATES.map((t) => t.slug);
    expect(slugs).toContain("nextjs-fullstack");
    expect(slugs).toContain("expo-mobile");
    expect(slugs).toContain("monorepo-express-tanstack");
    expect(slugs).toContain("tauri-react-sqlite");
    expect(slugs).toContain("electron-react-sqlite");
    expect(slugs).toContain("monorepo-desktop-mobile-pg");
    expect(DEFAULT_STARTER_TEMPLATES.length).toBeGreaterThanOrEqual(15);
    for (const tpl of DEFAULT_STARTER_TEMPLATES) {
      expect(tpl.stack.items.length).toBeGreaterThanOrEqual(3);
      expect(tpl.stack.platforms?.length ?? 0).toBeGreaterThanOrEqual(1);
      expect(tpl.stack.storage).toBeTruthy();
      expect(tpl.repoUrl).toMatch(/^https:\/\//);
    }
  });

  it("exposes template_detail, platforms, and storage_mode in get_project_status and get_structure", async () => {
    const projectId = "11111111-1111-4111-8111-111111111111";
    const mockProject = {
      id: projectId,
      userId: "user-1",
      title: "Kasir Next",
      idea: "Program kasir dengan template Next.js",
      language: "id",
      stage: "prd" as const,
      platforms: ["web", "mobile"] as ("web" | "desktop" | "mobile")[],
      storageMode: "non_local" as const,
      templateSlug: "nextjs-fullstack",
      summary: "Ringkasan struktur",
      answersSubmittedAt: new Date(),
    };

    getProjectForUserMock.mockResolvedValue(mockProject);
    countQuestionsForProjectMock.mockResolvedValue(0);
    getPrdCompletenessForProjectMock.mockResolvedValue({
      done: [],
      missing: ["overview"],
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
    expect(statusData?.platforms).toEqual(["web", "mobile"]);
    expect(statusData?.storage_mode).toBe("non_local");
    expect(statusData?.template_detail).toEqual({
      slug: "nextjs-fullstack",
      name: "Starter Next.js",
      stack: DEFAULT_STARTER_TEMPLATES[0]!.stack,
      repo_url: DEFAULT_STARTER_TEMPLATES[0]!.repoUrl,
    });

    const structRes = await getStructureTool.execute({ project_id: projectId }, ctx);
    const structData = (structRes.structuredContent as { data?: Record<string, unknown> })?.data;
    expect(structData?.platforms).toEqual(["web", "mobile"]);
    expect(structData?.storage_mode).toBe("non_local");
    expect(structData?.template_detail).toEqual({
      slug: "nextjs-fullstack",
      name: "Starter Next.js",
      stack: DEFAULT_STARTER_TEMPLATES[0]!.stack,
      repo_url: DEFAULT_STARTER_TEMPLATES[0]!.repoUrl,
    });
  });

  it("rejects unknown template_slug in start_project with VALIDATION_FAILED", async () => {
    const { startProjectTool } = await import("@/mcp/tools/start-project");
    const res = await startProjectTool.execute(
      {
        idea: "Aplikasi kasir warung dengan template tidak valid",
        language: "id",
        platforms: [],
        storage_mode: null,
        template_slug: "template-tidak-ada",
      },
      {
        auth: { tokenId: "t-1", userId: "user-1", scopedProjectId: null },
        appBaseUrl: "http://localhost:3000",
        deps: {
          authenticate: vi.fn(),
          listProjects: vi.fn(),
        },
      },
    );

    expect(res.isError).toBe(true);
    expect(
      (res.structuredContent as { code?: string } | undefined)?.code,
    ).toBe("VALIDATION_FAILED");
  });
});

