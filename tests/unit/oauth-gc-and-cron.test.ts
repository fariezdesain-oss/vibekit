import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  MAX_COMMENT_ATTACHMENTS_PER_PROJECT,
  MAX_COMMENT_ATTACHMENTS_PROJECT_BYTES,
} from "@/core/design-comment-attachments";

const pruneOAuthMock = vi.fn();
const pruneCommentsMock = vi.fn();

vi.mock("@/db/repositories/oauth/gc", () => ({
  pruneExpiredOAuthRecords: pruneOAuthMock,
  pruneResolvedCommentAttachments: pruneCommentsMock,
}));

describe("Internal GC cron route and attachment quotas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    pruneOAuthMock.mockResolvedValue({
      deletedAuthCodes: 2,
      deletedTokens: 5,
      deletedClients: 1,
    });
    pruneCommentsMock.mockResolvedValue({
      prunedAttachments: 3,
    });
  });

  it("exposes expected per-project comment attachment quotas", () => {
    expect(MAX_COMMENT_ATTACHMENTS_PER_PROJECT).toBe(30);
    expect(MAX_COMMENT_ATTACHMENTS_PROJECT_BYTES).toBe(30 * 1024 * 1024);
  });

  it("GET /api/internal/cron/cleanup fails closed when CRON_SECRET is missing and checks Bearer secret with timingSafeEqual", async () => {
    const prevSecret = process.env.CRON_SECRET;
    try {
      delete process.env.CRON_SECRET;
      const { GET } = await import("@/app/api/internal/cron/cleanup/route");

      const unconfiguredRes = await GET(
        new Request("https://vibekit.app/api/internal/cron/cleanup"),
      );
      expect(unconfiguredRes.status).toBe(503);

      process.env.CRON_SECRET = "cron_super_secret_value_123";
      const missingAuthRes = await GET(
        new Request("https://vibekit.app/api/internal/cron/cleanup"),
      );
      expect(missingAuthRes.status).toBe(401);

      const wrongAuthRes = await GET(
        new Request("https://vibekit.app/api/internal/cron/cleanup", {
          headers: { Authorization: "Bearer wrong_secret" },
        }),
      );
      expect(wrongAuthRes.status).toBe(401);

      const validRes = await GET(
        new Request("https://vibekit.app/api/internal/cron/cleanup", {
          headers: { Authorization: "Bearer cron_super_secret_value_123" },
        }),
      );
      expect(validRes.status).toBe(200);
      expect(validRes.headers.get("Cache-Control")).toBe("no-store");
      const body = (await validRes.json()) as {
        ok: boolean;
        oauth: { deletedAuthCodes: number; deletedTokens: number; deletedClients: number };
        commentAttachments: { prunedAttachments: number };
      };
      expect(body.ok).toBe(true);
      expect(body.oauth).toEqual({
        deletedAuthCodes: 2,
        deletedTokens: 5,
        deletedClients: 1,
      });
      expect(body.commentAttachments).toEqual({ prunedAttachments: 3 });
    } finally {
      if (prevSecret === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = prevSecret;
    }
  });
});
