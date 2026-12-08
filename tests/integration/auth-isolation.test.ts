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
  createTokenForUserMock,
} = vi.hoisted(() => ({
  requireSessionMock: vi.fn(),
  getProjectForUserMock: vi.fn(),
  listQuestionsWithAnswersMock: vi.fn(),
  listPrdForProjectMock: vi.fn(),
  getProjectStructureMock: vi.fn(),
  listTasksForProjectMock: vi.fn(),
  createTokenForUserMock: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  requireSession: requireSessionMock,
}));

vi.mock("@/db/repositories/tokens-repo", () => ({
  authenticateBearerToken: vi.fn(),
  createTokenForUser: createTokenForUserMock,
  createTokenForUserTx: vi.fn(
    async (params: {
      userId: string;
      name: string;
      projectId?: string;
      scopes?: string[];
    }) => {
      if (params.projectId) {
        const owned = await getProjectForUserMock(params.userId, params.projectId);
        if (!owned) {
          return {
            ok: false as const,
            code: "NOT_FOUND" as const,
            message: "Project tidak ditemukan.",
          };
        }
      }
      return {
        ok: true as const,
        ...(await createTokenForUserMock(
          params.userId,
          params.name,
          params.projectId,
          params.scopes,
        )),
      };
    },
  ),
  listUserTokens: vi.fn().mockResolvedValue([]),
  revokeUserToken: vi.fn(),
}));

vi.mock("@/db/repositories/projects-repo", () => ({
  getProjectForUser: getProjectForUserMock,
  listProjectsForUser: vi.fn().mockResolvedValue([]),
  createProjectTx: vi.fn(),
  updateProjectTitleTx: vi.fn(),
  deleteProjectForUser: vi.fn(),
}));

vi.mock("@/db/repositories/questions-repo", () => ({
  countQuestionsForProject: vi.fn().mockResolvedValue(0),
  listQuestionsWithAnswers: listQuestionsWithAnswersMock,
  saveQuestionsTx: vi.fn(),
  upsertAnswerTx: vi.fn(),
  submitAnswersTx: vi.fn(),
}));

vi.mock("@/db/repositories/prd-repo", () => ({
  getPrdCompletenessForProject: vi
    .fn()
    .mockResolvedValue({ done: [], missing: [] }),
  listPrdForProject: listPrdForProjectMock,
  upsertPrdSectionTx: vi.fn(),
  compileFullPrdMarkdown: vi.fn(),
}));

vi.mock("@/db/repositories/features-repo", () => ({
  getProjectStructure: getProjectStructureMock,
  listParentFeatureKeys: vi.fn().mockResolvedValue([]),
  replaceProjectStructureTx: vi.fn(),
}));

vi.mock("@/db/repositories/tasks-repo", () => ({
  listTasksForProject: listTasksForProjectMock,
  listTaskFeatureKeys: vi.fn().mockResolvedValue([]),
  getTaskCountsMap: vi.fn().mockResolvedValue(new Map()),
  createTasksTx: vi.fn(),
  claimNextTaskTx: vi.fn(),
  completeTaskTx: vi.fn(),
  failTaskTx: vi.fn(),
}));

vi.mock("@/db/repositories/events-repo", () => ({
  getLatestSyncEventIds: vi.fn().mockResolvedValue({
    answersSubmittedId: 0,
    structureSavedId: 0,
    prdUpdatedId: 0,
    tasksCreatedId: 0,
  }),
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

  it("blocks creating a scoped token for another user's projectId", async () => {
    requireSessionMock.mockResolvedValue({ user: { id: "user-b" } });
    const { POST } = await import("@/app/api/app/tokens/route");

    const res = await POST(
      new Request("http://localhost/api/app/tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Stolen Scope",
          projectId: PROJECT_A_ID,
        }),
      }),
    );

    expect(res.status).toBe(404);
    expect(createTokenForUserMock).not.toHaveBeenCalled();
  });

  it("filters MCP resources/list by scopedProjectId when set", async () => {
    const PROJECT_B_ID = "22222222-2222-4222-8222-222222222222";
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
          id: 3,
          method: "resources/list",
          params: {},
        }),
      }),
      {
        authenticate: async () => ({
          tokenId: "tok-s",
          userId: "user-a",
          scopedProjectId: PROJECT_A_ID,
        }),
        listProjects: async () => [
          {
            id: PROJECT_A_ID,
            title: "Project A",
            stage: "prd",
            progress: { todo: 0, in_progress: 0, done: 0, failed: 0 },
          },
          {
            id: PROJECT_B_ID,
            title: "Project B",
            stage: "prd",
            progress: { todo: 0, in_progress: 0, done: 0, failed: 0 },
          },
        ],
      },
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      result?: { resources?: Array<{ uri: string }> };
    };
    const uris = json.result?.resources?.map((r) => r.uri) ?? [];
    const projectUris = uris.filter((uri) =>
      uri.startsWith("vibekit://project/"),
    );
    expect(projectUris.length).toBe(4);
    expect(projectUris.every((uri) => uri.includes(PROJECT_A_ID))).toBe(true);
    expect(uris.some((uri) => uri.includes(PROJECT_B_ID))).toBe(false);
    expect(uris).toContain("vibekit://guides/better-auth");
  });
});

