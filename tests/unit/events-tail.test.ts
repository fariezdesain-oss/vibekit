import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockRequireSession,
  mockGetProjectForUser,
  mockGetProjectEventsAfter,
  mockGetLatestEventId,
} = vi.hoisted(() => ({
  mockRequireSession: vi.fn(),
  mockGetProjectForUser: vi.fn(),
  mockGetProjectEventsAfter: vi.fn(),
  mockGetLatestEventId: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  requireSession: mockRequireSession,
}));

vi.mock("@/db/repositories/projects-repo", () => ({
  getProjectForUser: mockGetProjectForUser,
}));

vi.mock("@/db/repositories/events-repo", () => ({
  getProjectEventsAfter: mockGetProjectEventsAfter,
  getLatestEventId: mockGetLatestEventId,
}));

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";

describe("GET /api/app/projects/[id]/events tail mode", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue({ user: { id: "u-1" } });
    mockGetProjectForUser.mockResolvedValue({
      id: PROJECT_ID,
      stage: "implementation",
      answersSubmittedAt: null,
    });
  });

  it("returns latestEventId and empty events array when tail=1 so long projects do not replay history", async () => {
    mockGetLatestEventId.mockResolvedValue(250);

    const { GET } = await import("@/app/api/app/projects/[id]/events/route");
    const res = await GET(
      new Request(`http://localhost/api/app/projects/${PROJECT_ID}/events?tail=1`),
      { params: Promise.resolve({ id: PROJECT_ID }) },
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      latestEventId?: number;
      events: unknown[];
    };
    expect(json.latestEventId).toBe(250);
    expect(json.events).toEqual([]);
    expect(mockGetProjectEventsAfter).not.toHaveBeenCalled();
  });

  it("returns incremental events and latestEventId when polling with after=250", async () => {
    mockGetProjectEventsAfter.mockResolvedValue([
      { id: 251, type: "task.completed", payload: {}, createdAt: new Date().toISOString() },
    ]);

    const { GET } = await import("@/app/api/app/projects/[id]/events/route");
    const res = await GET(
      new Request(`http://localhost/api/app/projects/${PROJECT_ID}/events?after=250`),
      { params: Promise.resolve({ id: PROJECT_ID }) },
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      latestEventId?: number;
      events: Array<{ id: number }>;
    };
    expect(json.latestEventId).toBe(251);
    expect(json.events).toHaveLength(1);
    expect(mockGetProjectEventsAfter).toHaveBeenCalledWith("u-1", PROJECT_ID, 250);
  });
});
