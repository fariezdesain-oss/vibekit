import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resolveCanonicalOrigin } from "@/core/oauth";
import { verifySameOriginMutation } from "@/lib/csrf";
import { OAUTH_CORS_HEADERS } from "@/lib/oauth-metadata";
import { dcrRegisterSchema } from "@/lib/schemas/oauth";

const {
  mockRequireSession,
  mockGetDesignCommentAttachmentById,
  mockGetProjectForUser,
  mockUpsertPrdSectionTx,
} = vi.hoisted(() => ({
  mockRequireSession: vi.fn(),
  mockGetDesignCommentAttachmentById: vi.fn(),
  mockGetProjectForUser: vi.fn(),
  mockUpsertPrdSectionTx: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  requireSession: mockRequireSession,
}));

vi.mock("@/db/repositories/design-comments-repo", () => ({
  getDesignCommentAttachmentById: mockGetDesignCommentAttachmentById,
}));

vi.mock("@/db/repositories/projects-repo", () => ({
  getProjectForUser: mockGetProjectForUser,
}));

vi.mock("@/db/repositories/prd-repo", () => ({
  upsertPrdSectionTx: mockUpsertPrdSectionTx,
}));

vi.mock("@/db/repositories/project-attachments-repo", () => ({
  listProjectAttachmentMetaForProject: vi.fn().mockResolvedValue([]),
}));

import { GET as getCommentAttachment } from "@/app/api/designkit/projects/[id]/comments/attachments/[attachmentId]/route";
import { savePrdSectionTool } from "@/mcp/tools/save-prd-section";

describe("Wave 6B — Security, OAuth 2.1, rate limits, and Cron GC", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("dcrRegisterSchema tolerates null grant_types and response_types", () => {
    const parsed = dcrRegisterSchema.safeParse({
      client_name: "ChatGPT",
      redirect_uris: ["https://chatgpt.com/connector_platform_oauth_redirect"],
      grant_types: null,
      response_types: null,
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.grant_types).toBeUndefined();
      expect(parsed.data.response_types).toBeUndefined();
    }
  });

  it("verifySameOriginMutation returns false instead of throwing on malformed X-Forwarded-Proto or Host", () => {
    const headers = new Headers({
      origin: "https://vibekit.example.com",
      host: "bad host:invalid:port",
      "x-forwarded-proto": "javascript:alert(1)",
    });
    expect(() => verifySameOriginMutation(headers)).not.toThrow();
    expect(verifySameOriginMutation(headers)).toBe(false);
  });

  it("resolveCanonicalOrigin forces https in production for non-loopback OAUTH_TRUSTED_HOSTS despite http header", () => {
    process.env.OAUTH_TRUSTED_HOSTS = "custom-mcp.example.com";
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    process.env.NEXT_PUBLIC_APP_URL = "https://vibekit.example.com";

    const req = new Request("http://custom-mcp.example.com/api/oauth/token", {
      headers: {
        host: "custom-mcp.example.com",
        "x-forwarded-proto": "http",
      },
    });
    expect(resolveCanonicalOrigin(req)).toBe("https://custom-mcp.example.com");
  });

  it("GET comment attachment returns 410 Gone when binary blob was pruned by retention GC", async () => {
    mockRequireSession.mockResolvedValue({ user: { id: "user-1" } });
    mockGetDesignCommentAttachmentById.mockResolvedValue({
      id: "22222222-2222-4222-8222-222222222222",
      commentId: "33333333-3333-4333-8333-333333333333",
      projectId: "11111111-1111-4111-8111-111111111111",
      filename: "shot.png",
      mimeType: "image/png",
      kind: "image",
      sizeBytes: 0,
      dataBase64: null,
      textContent: null,
      createdAt: new Date().toISOString(),
    });

    const res = await getCommentAttachment(
      new Request("http://localhost:3000/api/designkit/projects/x/comments/attachments/y"),
      {
        params: Promise.resolve({
          id: "11111111-1111-4111-8111-111111111111",
          attachmentId: "22222222-2222-4222-8222-222222222222",
        }),
      },
    );

    expect(res.status).toBe(410);
  });

  it("savePrdSectionTool maps FORBIDDEN_STAGE from upsertPrdSectionTx to MCP FORBIDDEN_STAGE", async () => {
    const projectId = "11111111-1111-4111-8111-111111111111";
    mockGetProjectForUser.mockResolvedValue({
      id: projectId,
      title: "Demo App",
      language: "id",
      stage: "prd",
      idea: "Kasir warung",
      structureApprovedAt: new Date(),
      prdApprovedAt: null,
    });
    mockUpsertPrdSectionTx.mockResolvedValue({
      ok: false,
      code: "FORBIDDEN_STAGE",
      message: "Struktur belum disetujui.",
    });

    const response = await savePrdSectionTool.execute(
      {
        project_id: projectId,
        section: "overview",
        content_markdown:
          "Aplikasi kasir sederhana untuk membantu pemilik warung mencatat transaksi harian secara cepat dan akurat.",
      },
      {
        auth: {
          userId: "user-1",
          tokenId: "tok-1",
          scopedProjectId: null,
          scopes: ["vibekit"],
        },
        appBaseUrl: "http://localhost:3000",
        deps: {} as never,
      },
    );

    expect(response.isError).toBe(true);
    const first = response.content[0];
    const text = first && first.type === "text" ? first.text : "";
    expect(text).toContain("FORBIDDEN_STAGE");
    expect(text).not.toContain("NOT_FOUND");
  });

  it("exposes Retry-After in OAUTH_CORS_HEADERS", () => {
    expect(OAUTH_CORS_HEADERS["Access-Control-Expose-Headers"]).toContain(
      "Retry-After",
    );
  });
});
