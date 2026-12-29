import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  designTokensOverrideSchema,
  updateDesignSetupSchema,
} from "@/lib/schemas/design";

const requireSessionMock = vi.fn();
const getProjectForUserMock = vi.fn();
const getDesignProjectSummaryForUserMock = vi.fn();
const getDesignRenderContextForUserMock = vi.fn();
const getDesignPageWithVersionsMock = vi.fn();
const resolveDesignFoundationBySlugMock = vi.fn();
const listDesignReferencesForProjectMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireSession: requireSessionMock,
}));

vi.mock("@/db/repositories/projects-repo", () => ({
  getProjectForUser: getProjectForUserMock,
}));

vi.mock("@/db/repositories/design-projects-repo", () => ({
  getDesignProjectSummaryForUser: getDesignProjectSummaryForUserMock,
  getDesignRenderContextForUser: getDesignRenderContextForUserMock,
  startDesignProjectTx: vi.fn(),
  updateDesignSetupTx: vi.fn(),
  deleteDesignProjectTx: vi.fn(),
}));

vi.mock("@/db/repositories/design-pages-repo", () => ({
  getDesignPageWithVersions: getDesignPageWithVersionsMock,
  clearDesignPageVersionsTx: vi.fn(),
  saveDesignPlanTx: vi.fn(),
  approveOrRejectPlanTx: vi.fn(),
  setDesignPageApprovalTx: vi.fn(),
  completeOrReopenDesignTx: vi.fn(),
  releaseDesignPageClaimTx: vi.fn(),
}));

vi.mock("@/db/repositories/design-comments-repo", () => ({
  listDesignCommentsForProject: vi.fn(),
  createDesignCommentTx: vi.fn(),
  resolveOrUpdateDesignCommentTx: vi.fn(),
  deleteDesignCommentTx: vi.fn(),
}));

vi.mock("@/db/repositories/design-references-repo", () => ({
  listDesignReferencesForProject: listDesignReferencesForProjectMock,
  listDesignReferenceMetaForProject: listDesignReferencesForProjectMock,
  addDesignReferenceTx: vi.fn(),
  addDesignReferencesTx: vi.fn(),
  getDesignReferenceById: vi.fn(),
  deleteDesignReferenceTx: vi.fn(),
  toDesignReferenceMeta: (r: unknown) => r,
}));

vi.mock("@/db/repositories/design-foundations-repo", () => ({
  resolveDesignFoundationBySlug: resolveDesignFoundationBySlugMock,
}));

vi.mock("@/db/repositories/features-repo", () => ({
  getProjectStructure: vi.fn().mockResolvedValue({ features: [] }),
}));

vi.mock("@/db/repositories/design-media-repo", () => ({
  listDesignMediaAssetsForProject: vi.fn().mockResolvedValue([]),
  listDesignMediaAssetMetaForProject: vi.fn().mockResolvedValue([]),
}));

const VALID_ID = "11111111-1111-4111-8111-111111111111";
const VALID_CID = "22222222-2222-4222-8222-222222222222";

function makeCrossSiteRequest(method: string, url: string, body?: string) {
  return new Request(url, {
    method,
    headers: {
      "Sec-Fetch-Site": "cross-site",
      Origin: "https://evil.example",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body } : {}),
  });
}

describe("DesignKit API CSRF, validation, export headers, and Zod limits", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireSessionMock.mockResolvedValue({ user: { id: "u-1" } });
    getProjectForUserMock.mockResolvedValue(null);
    listDesignReferencesForProjectMock.mockResolvedValue([]);
    resolveDesignFoundationBySlugMock.mockResolvedValue(null);
  });

  it("enforces same-origin CSRF check on all 11 cookie-authenticated DesignKit mutation routes", async () => {
    const projectRoute = await import("@/app/api/designkit/projects/[id]/route");
    const completeRoute = await import("@/app/api/designkit/projects/[id]/complete/route");
    const reopenRoute = await import("@/app/api/designkit/projects/[id]/reopen/route");
    const planRoute = await import("@/app/api/designkit/projects/[id]/plan/route");
    const planApproveRoute = await import("@/app/api/designkit/projects/[id]/plan/approve/route");
    const planRejectRoute = await import("@/app/api/designkit/projects/[id]/plan/reject/route");
    const pageRoute = await import("@/app/api/designkit/projects/[id]/pages/[key]/route");
    const pageApproveRoute = await import("@/app/api/designkit/projects/[id]/pages/[key]/approve/route");
    const pageRevisionRoute = await import("@/app/api/designkit/projects/[id]/pages/[key]/request-revision/route");
    const pageReleaseClaimRoute = await import("@/app/api/designkit/projects/[id]/pages/[key]/release-claim/route");
    const pageCommentsRoute = await import("@/app/api/designkit/projects/[id]/pages/[key]/comments/route");
    const commentByIdRoute = await import("@/app/api/designkit/projects/[id]/comments/[cid]/route");

    const ctxId = { params: Promise.resolve({ id: VALID_ID }) };
    const ctxKey = { params: Promise.resolve({ id: VALID_ID, key: "beranda" }) };
    const ctxCid = { params: Promise.resolve({ id: VALID_ID, cid: VALID_CID }) };

    const responses = await Promise.all([
      projectRoute.POST(makeCrossSiteRequest("POST", "http://localhost/api/designkit/projects/1", "{}"), ctxId),
      projectRoute.PATCH(makeCrossSiteRequest("PATCH", "http://localhost/api/designkit/projects/1", "{}"), ctxId),
      projectRoute.DELETE(makeCrossSiteRequest("DELETE", "http://localhost/api/designkit/projects/1"), ctxId),
      completeRoute.POST(makeCrossSiteRequest("POST", "http://localhost/api/designkit/projects/1/complete"), ctxId),
      reopenRoute.POST(makeCrossSiteRequest("POST", "http://localhost/api/designkit/projects/1/reopen"), ctxId),
      planRoute.PUT(makeCrossSiteRequest("PUT", "http://localhost/api/designkit/projects/1/plan", "{}"), ctxId),
      planApproveRoute.POST(makeCrossSiteRequest("POST", "http://localhost/api/designkit/projects/1/plan/approve"), ctxId),
      planRejectRoute.POST(makeCrossSiteRequest("POST", "http://localhost/api/designkit/projects/1/plan/reject"), ctxId),
      pageRoute.DELETE(makeCrossSiteRequest("DELETE", "http://localhost/api/designkit/projects/1/pages/beranda"), ctxKey),
      pageApproveRoute.POST(makeCrossSiteRequest("POST", "http://localhost/api/designkit/projects/1/pages/beranda/approve"), ctxKey),
      pageRevisionRoute.POST(makeCrossSiteRequest("POST", "http://localhost/api/designkit/projects/1/pages/beranda/request-revision"), ctxKey),
      pageReleaseClaimRoute.POST(makeCrossSiteRequest("POST", "http://localhost/api/designkit/projects/1/pages/beranda/release-claim"), ctxKey),
      pageCommentsRoute.POST(makeCrossSiteRequest("POST", "http://localhost/api/designkit/projects/1/pages/beranda/comments", "{}"), ctxKey),
      commentByIdRoute.PATCH(makeCrossSiteRequest("PATCH", "http://localhost/api/designkit/projects/1/comments/2", "{}"), ctxCid),
      commentByIdRoute.DELETE(makeCrossSiteRequest("DELETE", "http://localhost/api/designkit/projects/1/comments/2"), ctxCid),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(403);
    }
  });

  it("rejects invalid ?version query params with 400 VALIDATION_FAILED on pages/[key]", async () => {
    const pageRoute = await import("@/app/api/designkit/projects/[id]/pages/[key]/route");
    const ctxKey = { params: Promise.resolve({ id: VALID_ID, key: "beranda" }) };

    for (const bad of ["abc", "0", "-3", "1.5"]) {
      const res = await pageRoute.GET(
        new Request(`http://localhost/api/designkit/projects/${VALID_ID}/pages/beranda?version=${bad}`),
        ctxKey,
      );
      expect(res.status).toBe(400);
      const body = (await res.json()) as { error: { code: string } };
      expect(body.error.code).toBe("VALIDATION_FAILED");
    }
  });

  it("caps pageBackgroundPatterns in designTokensOverrideSchema at 50 keys", () => {
    const tooMany: Record<string, { pattern: string; tone: "neutral" }> = {};
    for (let i = 1; i <= 51; i += 1) {
      tooMany[`page-${i}`] = { pattern: "dots", tone: "neutral" };
    }
    expect(
      designTokensOverrideSchema.safeParse({ pageBackgroundPatterns: tooMany }).success,
    ).toBe(false);

    const maxAllowed: Record<string, { pattern: string; tone: "neutral" }> = {};
    for (let i = 1; i <= 50; i += 1) {
      maxAllowed[`page-${i}`] = { pattern: "dots", tone: "neutral" };
    }
    expect(
      designTokensOverrideSchema.safeParse({ pageBackgroundPatterns: maxAllowed }).success,
    ).toBe(true);
  });

  it("accepts optional colorMode ('light' | 'dark') in designTokensOverrideSchema and rejects invalid values", () => {
    expect(designTokensOverrideSchema.safeParse({ colorMode: "dark" }).success).toBe(true);
    expect(designTokensOverrideSchema.safeParse({ colorMode: "light" }).success).toBe(true);
    expect(designTokensOverrideSchema.safeParse({ colorMode: "sepia" }).success).toBe(false);
  });

  it("sets private no-store cache headers and nosniff (plus CSP on HTML) on export endpoints", async () => {
    const designSummary = {
      project: { id: VALID_ID, title: "Kasir", language: "id" },
      design: {
        platform: "web" as const,
        foundationSlug: null,
        uiStyle: "neo-brutalism" as const,
        tokensOverride: null,
        userBrief: null,
        designNotes: null,
      },
      pages: [
        {
          key: "beranda",
          title: "Beranda",
          route: "/beranda",
          purpose: "Ringkasan kasir",
          status: "approved",
          version: 1,
          html: "<main><h1>Beranda</h1><p>Isi kasir warung.</p></main>",
        },
      ],
    };
    getDesignProjectSummaryForUserMock.mockResolvedValue(designSummary);
    getDesignPageWithVersionsMock.mockResolvedValue({
      page: designSummary.pages[0],
      html: designSummary.pages[0]!.html,
      version: 1,
      versions: [],
    });

    const exportHtmlRoute = await import("@/app/api/designkit/projects/[id]/export/[key]/route");
    const designMdRoute = await import("@/app/api/designkit/projects/[id]/design.md/route");
    const exportZipRoute = await import("@/app/api/designkit/projects/[id]/export.zip/route");

    const htmlRes = await exportHtmlRoute.GET(
      new Request(`http://localhost/api/designkit/projects/${VALID_ID}/export/beranda.html`),
      { params: Promise.resolve({ id: VALID_ID, key: "beranda.html" }) },
    );
    expect(htmlRes.headers.get("Cache-Control")).toBe("private, no-store");
    expect(htmlRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(htmlRes.headers.get("Content-Security-Policy")).toContain("script-src 'none'");

    const mdRes = await designMdRoute.GET(
      new Request(`http://localhost/api/designkit/projects/${VALID_ID}/design.md`),
      { params: Promise.resolve({ id: VALID_ID }) },
    );
    expect(mdRes.headers.get("Cache-Control")).toBe("private, no-store");
    expect(mdRes.headers.get("X-Content-Type-Options")).toBe("nosniff");

    const zipRes = await exportZipRoute.GET(
      new Request(`http://localhost/api/designkit/projects/${VALID_ID}/export.zip`),
      { params: Promise.resolve({ id: VALID_ID }) },
    );
    expect(zipRes.headers.get("Cache-Control")).toBe("private, no-store");
    expect(zipRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("checks project ownership and Content-Length before buffering multipart formData on POST references", async () => {
    const refsRoute = await import("@/app/api/designkit/projects/[id]/references/route");
    const formDataSpy = vi.fn(async () => new FormData());
    const req = new Request(`http://localhost/api/designkit/projects/${VALID_ID}/references`, {
      method: "POST",
      headers: {
        "Sec-Fetch-Site": "same-origin",
        "Content-Length": String(50 * 1024 * 1024),
      },
    });
    Object.defineProperty(req, "formData", { value: formDataSpy });

    const oversizedRes = await refsRoute.POST(req, {
      params: Promise.resolve({ id: VALID_ID }),
    });
    expect(oversizedRes.status).toBe(413);
    expect(formDataSpy).not.toHaveBeenCalled();

    const notOwnedReq = new Request(`http://localhost/api/designkit/projects/${VALID_ID}/references`, {
      method: "POST",
      headers: {
        "Sec-Fetch-Site": "same-origin",
        "Content-Length": "1024",
      },
    });
    Object.defineProperty(notOwnedReq, "formData", { value: formDataSpy });
    getProjectForUserMock.mockResolvedValue(null);

    const notFoundRes = await refsRoute.POST(notOwnedReq, {
      params: Promise.resolve({ id: VALID_ID }),
    });
    expect(notFoundRes.status).toBe(404);
    expect(formDataSpy).not.toHaveBeenCalled();
  });

  it("validates page key with kebabKeySchema on GET/DELETE pages/[key] and sets private cache headers", async () => {
    const pageRoute = await import("@/app/api/designkit/projects/[id]/pages/[key]/route");

    for (const badKey of ["../etc", "BadKey", "beranda_1"]) {
      const badGet = await pageRoute.GET(
        new Request(`http://localhost/api/designkit/projects/${VALID_ID}/pages/${badKey}`),
        { params: Promise.resolve({ id: VALID_ID, key: badKey }) },
      );
      expect(badGet.status).toBe(400);

      const badDelete = await pageRoute.DELETE(
        new Request(`http://localhost/api/designkit/projects/${VALID_ID}/pages/${badKey}`, {
          method: "DELETE",
          headers: { "Sec-Fetch-Site": "same-origin" },
        }),
        { params: Promise.resolve({ id: VALID_ID, key: badKey }) },
      );
      expect(badDelete.status).toBe(400);
    }

    getDesignRenderContextForUserMock.mockResolvedValue({
      project: { id: VALID_ID, language: "id" },
      design: null,
    });
    getDesignPageWithVersionsMock.mockResolvedValue({
      page: { key: "beranda", title: "Beranda", status: "planned", version: 0 },
      html: null,
      version: 0,
      versions: [],
    });

    const okGet = await pageRoute.GET(
      new Request(`http://localhost/api/designkit/projects/${VALID_ID}/pages/beranda`),
      { params: Promise.resolve({ id: VALID_ID, key: "beranda" }) },
    );
    expect(okGet.status).toBe(200);
    expect(requireSessionMock).toHaveBeenCalledWith({ disableCookieCache: true });
    expect(okGet.headers.get("Cache-Control")).toBe("private, no-store");
    expect(okGet.headers.get("X-Content-Type-Options")).toBe("nosniff");

    expect(
      updateDesignSetupSchema.safeParse({
        page_background_pattern_patch: {
          page_key: "kasir",
          entry: { pattern: "grid", tone: "neutral" },
        },
      }).success,
    ).toBe(true);
  });

  it("aborts chunked multipart upload without Content-Length when stream exceeds limit (413)", async () => {
    getProjectForUserMock.mockResolvedValue({ id: VALID_ID, userId: "u-1" });
    const mediaRoute = await import("@/app/api/designkit/projects/[id]/media/route");

    let chunksPulled = 0;
    const hugeStream = new ReadableStream<Uint8Array>({
      pull(controller) {
        chunksPulled += 1;
        if (chunksPulled > 30) {
          controller.close();
          return;
        }
        controller.enqueue(new Uint8Array(128 * 1024).fill(65));
      },
    });

    const chunkedReq = new Request(
      `http://localhost/api/designkit/projects/${VALID_ID}/media`,
      {
        method: "POST",
        headers: {
          "Sec-Fetch-Site": "same-origin",
          "Content-Type": "multipart/form-data; boundary=----vkbound",
        },
        body: hugeStream,
        duplex: "half",
      } as RequestInit,
    );

    const res = await mediaRoute.POST(chunkedReq, {
      params: Promise.resolve({ id: VALID_ID }),
    });
    expect(res.status).toBe(413);
    // Route limit is MAX_DESIGN_MEDIA_GLB_BYTES (2 MB) + 256 KB = 18 chunks of 128 KB (+ stream prefetch).
    expect(chunksPulled).toBeLessThanOrEqual(21);
    expect(chunksPulled).toBeLessThan(30);
  });

  it("rejects oversized JSON body (> 256 KB) on POST /api/designkit/template-packs with 413", async () => {
    const tplRoute = await import("@/app/api/designkit/template-packs/route");
    const bigPayload = JSON.stringify({
      name: "Oversized Pack",
      description: "x".repeat(300 * 1024),
    });

    const req = new Request("http://localhost/api/designkit/template-packs", {
      method: "POST",
      headers: {
        "Sec-Fetch-Site": "same-origin",
        "Content-Type": "application/json",
      },
      body: bigPayload,
    });

    const res = await tplRoute.POST(req);
    expect(res.status).toBe(413);
  });
});

