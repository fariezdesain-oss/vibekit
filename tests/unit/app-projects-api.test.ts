import { beforeEach, describe, expect, it, vi } from "vitest";

const requireSessionMock = vi.fn();
const createProjectTxMock = vi.fn();
const listProjectsForUserMock = vi.fn();
const getProjectForUserMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireSession: requireSessionMock,
}));

vi.mock("@/db/repositories/projects-repo", () => ({
  createProjectTx: createProjectTxMock,
  listProjectsForUser: listProjectsForUserMock,
  getProjectForUser: getProjectForUserMock,
  updateProjectTitleTx: vi.fn(),
  deleteProjectForUser: vi.fn(),
}));

describe("Dashboard /api/app/projects routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    requireSessionMock.mockResolvedValue(null);
    const { GET } = await import("@/app/api/app/projects/route");
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it("returns 400 when idea is shorter than 10 characters", async () => {
    requireSessionMock.mockResolvedValue({ user: { id: "u-1" } });
    const { POST } = await import("@/app/api/app/projects/route");
    const res = await POST(
      new Request("http://localhost/api/app/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idea: "kasir" }),
      }),
    );
    expect(res.status).toBe(400);
    const json = (await res.json()) as { error: { code: string } };
    expect(json.error.code).toBe("VALIDATION_FAILED");
  });

  it("creates project and returns 201 for valid input", async () => {
    requireSessionMock.mockResolvedValue({ user: { id: "u-1" } });
    createProjectTxMock.mockResolvedValue({
      ok: true,
      project: {
        id: "11111111-1111-4111-8111-111111111111",
        title: "Aplikasi kasir warung",
        stage: "idea",
      },
    });
    const { POST } = await import("@/app/api/app/projects/route");
    const res = await POST(
      new Request("http://localhost/api/app/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea: "Aplikasi kasir warung dengan stok otomatis",
          language: "id",
          platforms: ["desktop", "mobile", "desktop"],
          storage_mode: "local",
          template_slug: "tauri-react-sqlite",
        }),
      }),
    );
    expect(res.status).toBe(201);
    expect(createProjectTxMock).toHaveBeenCalledWith({
      userId: "u-1",
      idea: "Aplikasi kasir warung dengan stok otomatis",
      title: undefined,
      language: "id",
      stage: "idea",
      platforms: ["desktop", "mobile"],
      storageMode: "local",
      templateSlug: "tauri-react-sqlite",
    });
  });

  it("accepts long project ideas above 10000 characters while rejecting below 10", async () => {
    const { createWebProjectSchema, startProjectSchema } = await import(
      "@/lib/schemas/project"
    );
    const fiftyThousand = "A".repeat(50_000);
    expect(createWebProjectSchema.safeParse({ idea: fiftyThousand }).success).toBe(
      true,
    );
    expect(startProjectSchema.safeParse({ idea: fiftyThousand }).success).toBe(
      true,
    );
    expect(
      createWebProjectSchema.safeParse({ idea: "pendek" }).success,
    ).toBe(false);
  });

  it("accepts 25000-char idea in POST /api/app/projects and rejects bodies above 512 KB with 413", async () => {
    requireSessionMock.mockResolvedValue({ user: { id: "u-1" } });
    const longIdea = "A".repeat(25_000);
    createProjectTxMock.mockResolvedValue({
      ok: true,
      project: {
        id: "11111111-1111-4111-8111-111111111111",
        title: "Ide panjang",
        stage: "idea",
      },
    });
    const { POST } = await import("@/app/api/app/projects/route");

    const okRes = await POST(
      new Request("http://localhost/api/app/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idea: longIdea }),
      }),
    );
    expect(okRes.status).toBe(201);
    expect(createProjectTxMock).toHaveBeenCalledWith(
      expect.objectContaining({ idea: longIdea }),
    );

    vi.clearAllMocks();
    requireSessionMock.mockResolvedValue({ user: { id: "u-1" } });

    const oversizedRes = await POST(
      new Request("http://localhost/api/app/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idea: "B".repeat(530_000) }),
      }),
    );
    expect(oversizedRes.status).toBe(413);
    const oversizedJson = (await oversizedRes.json()) as {
      error: { code: string };
    };
    expect(oversizedJson.error.code).toBe("PAYLOAD_TOO_LARGE");
    expect(createProjectTxMock).not.toHaveBeenCalled();
  });

  it("returns 400 when template_slug does not match any starter template", async () => {
    requireSessionMock.mockResolvedValue({ user: { id: "u-1" } });
    const { POST } = await import("@/app/api/app/projects/route");
    const res = await POST(
      new Request("http://localhost/api/app/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea: "Aplikasi kasir warung dengan stok otomatis",
          template_slug: "slug-palsu-tidak-ada",
        }),
      }),
    );
    expect(res.status).toBe(400);
    const json = (await res.json()) as { error: { code: string } };
    expect(json.error.code).toBe("VALIDATION_FAILED");
    expect(createProjectTxMock).not.toHaveBeenCalled();
  });

  it("blocks cross-origin POST /api/app/projects and requires fresh session (disableCookieCache)", async () => {
    requireSessionMock.mockResolvedValue({ user: { id: "u-1" } });
    const { POST } = await import("@/app/api/app/projects/route");

    const crossOriginRes = await POST(
      new Request("https://vibekit.app/api/app/projects", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://evil.example",
        },
        body: JSON.stringify({
          idea: "Aplikasi kasir warung dengan stok otomatis",
        }),
      }),
    );
    expect(crossOriginRes.status).toBe(403);
    expect(requireSessionMock).not.toHaveBeenCalled();

    const sameOriginRes = await POST(
      new Request("https://vibekit.app/api/app/projects", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://vibekit.app",
        },
        body: JSON.stringify({ idea: "pendek" }),
      }),
    );
    expect(sameOriginRes.status).toBe(400);
    expect(requireSessionMock).toHaveBeenCalledWith({
      disableCookieCache: true,
    });
  });
});

