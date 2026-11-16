import { beforeEach, describe, expect, it, vi } from "vitest";
import { readVibeKitResource } from "@/mcp/resources";
import { handleMcpHttpRequest } from "@/mcp/http-handler";

const PROJECT_A_ID = "11111111-1111-4111-8111-111111111111";

const {
  requireSessionMock,
  getProjectForUserMock,
  listQuestionsWithAnswersMock,
  listPrdForProjectMock,
  getProjectStructureMock,
  listTasksForProjectMock,
} = vi.hoisted(() => ({
  requireSessionMock: vi.fn(),
  getProjectForUserMock: vi.fn(),
  listQuestionsWithAnswersMock: vi.fn(),
  listPrdForProjectMock: vi.fn(),
  getProjectStructureMock: vi.fn(),
  listTasksForProjectMock: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  requireSession: requireSessionMock,
}));

vi.mock("@/db/repositories/projects-repo", () => ({
  getProjectForUser: getProjectForUserMock,
  listProjectsForUser: vi.fn().mockResolvedValue([]),
  createProjectTx: vi.fn(),
  updateProjectTitleTx: vi.fn(),
  deleteProjectForUser: vi.fn(),
}));

vi.mock("@/db/repositories/questions-repo", () => ({
  listQuestionsWithAnswers: listQuestionsWithAnswersMock,
  saveQuestionsTx: vi.fn(),
  upsertAnswerTx: vi.fn(),
  submitAnswersTx: vi.fn(),
}));

vi.mock("@/db/repositories/prd-repo", () => ({
  listPrdForProject: listPrdForProjectMock,
  upsertPrdSectionTx: vi.fn(),
  compileFullPrdMarkdown: vi.fn(),
}));

vi.mock("@/db/repositories/features-repo", () => ({
  getProjectStructure: getProjectStructureMock,
  replaceProjectStructureTx: vi.fn(),
  registerStructureTaskCountChecker: vi.fn(),
}));

vi.mock("@/db/repositories/tasks-repo", () => ({
  listTasksForProject: listTasksForProjectMock,
  getTaskCountsMap: vi.fn().mockResolvedValue(new Map()),
  createTasksTx: vi.fn(),
  claimNextTaskTx: vi.fn(),
  completeTaskTx: vi.fn(),
  failTaskTx: vi.fn(),
}));

describe("Cross-user authorization isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Simulate DB queries filtering by userId: User A owns PROJECT_A_ID, User B gets null.
    getProjectForUserMock.mockImplementation(
      async (userId: string, projectId: string) =>
        userId === "user-a" && projectId === PROJECT_A_ID
          ? { id: PROJECT_A_ID, userId: "user-a", title: "A", stage: "prd" }
          : null,
    );
    listQuestionsWithAnswersMock.mockImplementation(async (userId: string) =>
      userId === "user-a" ? { project: { id: PROJECT_A_ID }, items: [] } : null,
    );
    listPrdForProjectMock.mockImplementation(async (userId: string) =>
      userId === "user-a" ? { project: { id: PROJECT_A_ID }, sections: [] } : null,
    );
    getProjectStructureMock.mockImplementation(async (userId: string) =>
      userId === "user-a" ? { project: { id: PROJECT_A_ID }, features: [] } : null,
    );
    listTasksForProjectMock.mockImplementation(async (userId: string) =>
      userId === "user-a" ? { project: { id: PROJECT_A_ID }, tasks: [] } : null,
    );
  });

  it("prevents User B from reading or deleting User A's project via Dashboard API", async () => {
    requireSessionMock.mockResolvedValue({ user: { id: "user-b" } });
    const { GET, DELETE } = await import(
      "@/app/api/app/projects/[id]/route"
    );

    const getRes = await GET(new Request("http://localhost"), {
      params: Promise.resolve({ id: PROJECT_A_ID }),
    });
    expect(getRes.status).toBe(404);

    const delRes = await DELETE(new Request("http://localhost"), {
      params: Promise.resolve({ id: PROJECT_A_ID }),
    });
    expect(delRes.status).toBe(404);
  });

  it("prevents User B from accessing User A's project via MCP tools and resources", async () => {
    const res = await handleMcpHttpRequest(
      new Request("http://localhost:3000/api/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          Authorization: "Bearer vk_user_b",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: {
            name: "get_project_status",
            arguments: { project_id: PROJECT_A_ID },
          },
        }),
      }),
      {
        authenticate: async () => ({
          tokenId: "tok-b",
          userId: "user-b",
          scopedProjectId: null,
        }),
        listProjects: async () => [],
      },
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      result?: { isError?: boolean; content?: Array<{ text?: string }> };
    };
    expect(json.result?.isError).toBe(true);
    expect(json.result?.content?.[0]?.text).toContain("KODE: NOT_FOUND");

    await expect(
      readVibeKitResource(`vibekit://project/${PROJECT_A_ID}/prd`, {
        tokenId: "tok-b",
        userId: "user-b",
        scopedProjectId: null,
      }),
    ).rejects.toThrow(/tidak ditemukan/i);
  });

  it("blocks scoped API token from accessing another project_id", async () => {
    const res = await handleMcpHttpRequest(
      new Request("http://localhost:3000/api/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          Authorization: "Bearer vk_scoped",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 2,
          method: "tools/call",
          params: {
            name: "get_project_status",
            arguments: { project_id: PROJECT_A_ID },
          },
        }),
      }),
      {
        authenticate: async () => ({
          tokenId: "tok-s",
          userId: "user-a",
          scopedProjectId: "22222222-2222-4222-8222-222222222222",
        }),
        listProjects: async () => [],
      },
    );

    const json = (await res.json()) as {
      result?: { isError?: boolean; content?: Array<{ text?: string }> };
    };
    expect(json.result?.isError).toBe(true);
    expect(json.result?.content?.[0]?.text).toContain("KODE: NOT_FOUND");
  });
});

