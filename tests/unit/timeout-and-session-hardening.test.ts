import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildSessionExpiredLoginPath } from "@/lib/auth-guard";

const {
  mockRequireSession,
  mockReleaseDesignPageClaimTx,
  mockGetDesignRenderContextForUser,
  mockGetDesignPageWithVersions,
  mockGetProjectStructure,
} = vi.hoisted(() => ({
  mockRequireSession: vi.fn(),
  mockReleaseDesignPageClaimTx: vi.fn(),
  mockGetDesignRenderContextForUser: vi.fn(),
  mockGetDesignPageWithVersions: vi.fn(),
  mockGetProjectStructure: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  requireSession: mockRequireSession,
}));

vi.mock("@/db/repositories/design-pages-repo", () => ({
  clearDesignPageVersionsTx: vi.fn(),
  getDesignPageWithVersions: mockGetDesignPageWithVersions,
  releaseDesignPageClaimTx: mockReleaseDesignPageClaimTx,
}));

vi.mock("@/db/repositories/design-projects-repo", () => ({
  getDesignRenderContextForUser: mockGetDesignRenderContextForUser,
}));

vi.mock("@/db/repositories/features-repo", () => ({
  getProjectStructure: mockGetProjectStructure,
}));

vi.mock("@/db/repositories/design-foundations-repo", () => ({
  resolveDesignFoundationBySlug: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/db/repositories/design-media-repo", () => ({
  listDesignMediaAssetsForProject: vi.fn().mockResolvedValue([]),
  listDesignMediaAssetMetaForProject: vi.fn().mockResolvedValue([]),
}));

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";

describe("Timeout & session hardening", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireSession.mockResolvedValue({ user: { id: "user-1" } });
  });

  it("builds safe session-expired login URLs with ?next= and blocks open redirects", () => {
    expect(
      buildSessionExpiredLoginPath(`/designkit/p/${PROJECT_ID}?tab=canvas`),
    ).toBe(
      `/login?next=${encodeURIComponent(`/designkit/p/${PROJECT_ID}?tab=canvas`)}&reason=session_expired`,
    );

    expect(buildSessionExpiredLoginPath("https://evil.example/phish")).toBe(
      `/login?next=${encodeURIComponent("/app")}&reason=session_expired`,
    );
  });

  it("enforces same-origin, auth, validation, and no-store cache on POST release-claim", async () => {
    const { POST } = await import(
      "@/app/api/designkit/projects/[id]/pages/[key]/release-claim/route"
    );

    const crossOriginRes = await POST(
      new Request(
        `https://app.vibekit.test/api/designkit/projects/${PROJECT_ID}/pages/home/release-claim`,
        {
          method: "POST",
          headers: { "sec-fetch-site": "cross-site" },
        },
      ),
      { params: Promise.resolve({ id: PROJECT_ID, key: "home" }) },
    );
    expect(crossOriginRes.status).toBe(403);

    mockRequireSession.mockResolvedValueOnce(null);
    const unauthRes = await POST(
      new Request(
        `https://app.vibekit.test/api/designkit/projects/${PROJECT_ID}/pages/home/release-claim`,
        {
          method: "POST",
          headers: { "sec-fetch-site": "same-origin" },
        },
      ),
      { params: Promise.resolve({ id: PROJECT_ID, key: "home" }) },
    );
    expect(unauthRes.status).toBe(401);

    const badKeyRes = await POST(
      new Request(
        `https://app.vibekit.test/api/designkit/projects/${PROJECT_ID}/pages/BAD_KEY/release-claim`,
        {
          method: "POST",
          headers: { "sec-fetch-site": "same-origin" },
        },
      ),
      { params: Promise.resolve({ id: PROJECT_ID, key: "BAD_KEY" }) },
    );
    expect(badKeyRes.status).toBe(400);

    mockReleaseDesignPageClaimTx.mockResolvedValueOnce({
      ok: true,
      page: { key: "home" },
    });
    const okRes = await POST(
      new Request(
        `https://app.vibekit.test/api/designkit/projects/${PROJECT_ID}/pages/home/release-claim`,
        {
          method: "POST",
          headers: { "sec-fetch-site": "same-origin" },
        },
      ),
      { params: Promise.resolve({ id: PROJECT_ID, key: "home" }) },
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Cache-Control")).toBe("private, no-store");
    expect(mockReleaseDesignPageClaimTx).toHaveBeenCalledWith({
      userId: "user-1",
      projectId: PROJECT_ID,
      pageKey: "home",
    });
  });

  it("supports ?canvasMode=1 and returns openComments on GET pages/[key]", async () => {
    mockGetDesignRenderContextForUser.mockResolvedValueOnce({
      project: { id: PROJECT_ID, language: "id" },
      design: {
        platform: "web",
        foundationSlug: null,
        uiStyle: "custom",
        tokensOverride: null,
      },
    });
    mockGetProjectStructure.mockResolvedValueOnce({ features: [] });
    mockGetDesignPageWithVersions.mockResolvedValueOnce({
      page: {
        id: "page-1",
        key: "home",
        platform: "web",
        status: "drafted",
        version: 1,
      },
      html: "<main><h1>Beranda</h1></main>",
      version: 1,
      lint: null,
      versions: [],
      openComments: 3,
    });

    const { GET } = await import(
      "@/app/api/designkit/projects/[id]/pages/[key]/route"
    );
    const res = await GET(
      new Request(
        `https://app.vibekit.test/api/designkit/projects/${PROJECT_ID}/pages/home?canvasMode=1`,
      ),
      { params: Promise.resolve({ id: PROJECT_ID, key: "home" }) },
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      openComments?: number;
      renderedHtml?: string | null;
    };
    expect(json.openComments).toBe(3);
    expect(typeof json.renderedHtml).toBe("string");
  });
});
