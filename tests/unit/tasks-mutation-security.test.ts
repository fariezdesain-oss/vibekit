import { beforeEach, describe, expect, it, vi } from "vitest";

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";
const requireSessionMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireSession: requireSessionMock,
}));

vi.mock("@/db/repositories/tasks-repo", () => ({
  listTasksForProject: vi.fn(),
  createManualTaskTx: vi.fn(),
  bulkUpdateTaskStatusTx: vi.fn(),
  bulkDeleteTasksTx: vi.fn(),
  updateManualTaskTx: vi.fn(),
  deleteManualTaskTx: vi.fn(),
}));

vi.mock("@/db/repositories/projects-repo", () => ({
  approveProjectGateTx: vi.fn(),
}));

function makeCrossSiteRequest(method: "POST" | "PATCH" | "DELETE", body?: unknown) {
  return new Request(`http://localhost:3000/api/app/projects/${PROJECT_ID}/tasks`, {
    method,
    headers: {
      "sec-fetch-site": "cross-site",
      origin: "https://evil.example",
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

function makeSameOriginRequest(method: "POST" | "PATCH" | "DELETE", body?: unknown) {
  return new Request(`http://localhost:3000/api/app/projects/${PROJECT_ID}/tasks`, {
    method,
    headers: {
      "sec-fetch-site": "same-origin",
      origin: "http://localhost:3000",
      host: "localhost:3000",
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

describe("Kanban tasks & approve gate mutation security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks cross-site requests and disables cookie cache on /tasks handlers", async () => {
    const tasksRoute = await import("@/app/api/app/projects/[id]/tasks/route");
    const cases: Array<{
      method: "POST" | "PATCH" | "DELETE";
      handler: typeof tasksRoute.POST;
      body: unknown;
    }> = [
      { method: "POST", handler: tasksRoute.POST, body: { title: "Test" } },
      {
        method: "PATCH",
        handler: tasksRoute.PATCH,
        body: { keys: ["T-001"], status: "done" },
      },
      {
        method: "DELETE",
        handler: tasksRoute.DELETE,
        body: { keys: ["T-001"] },
      },
    ];

    for (const c of cases) {
      const forbiddenRes = await c.handler(
        makeCrossSiteRequest(c.method, c.body),
        { params: Promise.resolve({ id: PROJECT_ID }) },
      );
      expect(forbiddenRes.status).toBe(403);
      expect(await forbiddenRes.json()).toMatchObject({
        error: { code: "FORBIDDEN" },
      });
      expect(requireSessionMock).not.toHaveBeenCalled();

      requireSessionMock.mockResolvedValueOnce(null);
      const unauthRes = await c.handler(
        makeSameOriginRequest(c.method, c.body),
        { params: Promise.resolve({ id: PROJECT_ID }) },
      );
      expect(unauthRes.status).toBe(401);
      expect(requireSessionMock).toHaveBeenCalledWith({
        disableCookieCache: true,
      });
      vi.clearAllMocks();
    }
  });

  it("blocks cross-site requests and disables cookie cache on /tasks/[key] and /approve handlers", async () => {
    const taskKeyRoute = await import(
      "@/app/api/app/projects/[id]/tasks/[key]/route"
    );
    const approveRoute = await import(
      "@/app/api/app/projects/[id]/approve/route"
    );

    const patchCross = await taskKeyRoute.PATCH(
      makeCrossSiteRequest("PATCH", { status: "done" }),
      { params: Promise.resolve({ id: PROJECT_ID, key: "T-001" }) },
    );
    expect(patchCross.status).toBe(403);
    expect(requireSessionMock).not.toHaveBeenCalled();

    requireSessionMock.mockResolvedValueOnce(null);
    const patchUnauth = await taskKeyRoute.PATCH(
      makeSameOriginRequest("PATCH", { status: "done" }),
      { params: Promise.resolve({ id: PROJECT_ID, key: "T-001" }) },
    );
    expect(patchUnauth.status).toBe(401);
    expect(requireSessionMock).toHaveBeenCalledWith({
      disableCookieCache: true,
    });
    vi.clearAllMocks();

    const delCross = await taskKeyRoute.DELETE(makeCrossSiteRequest("DELETE"), {
      params: Promise.resolve({ id: PROJECT_ID, key: "T-001" }),
    });
    expect(delCross.status).toBe(403);
    expect(requireSessionMock).not.toHaveBeenCalled();

    requireSessionMock.mockResolvedValueOnce(null);
    const delUnauth = await taskKeyRoute.DELETE(makeSameOriginRequest("DELETE"), {
      params: Promise.resolve({ id: PROJECT_ID, key: "T-001" }),
    });
    expect(delUnauth.status).toBe(401);
    expect(requireSessionMock).toHaveBeenCalledWith({
      disableCookieCache: true,
    });
    vi.clearAllMocks();

    const approveCross = await approveRoute.POST(
      makeCrossSiteRequest("POST", { gate: "execution" }),
      { params: Promise.resolve({ id: PROJECT_ID }) },
    );
    expect(approveCross.status).toBe(403);
    expect(requireSessionMock).not.toHaveBeenCalled();

    requireSessionMock.mockResolvedValueOnce(null);
    const approveUnauth = await approveRoute.POST(
      makeSameOriginRequest("POST", { gate: "execution" }),
      { params: Promise.resolve({ id: PROJECT_ID }) },
    );
    expect(approveUnauth.status).toBe(401);
    expect(requireSessionMock).toHaveBeenCalledWith({
      disableCookieCache: true,
    });
  });
});

