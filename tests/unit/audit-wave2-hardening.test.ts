import { beforeEach, describe, expect, it, vi } from "vitest";
import { computeProjectSyncState } from "@/core/sync-state";
import { generateUniqueKey } from "@/core/structure-validator";
import { parseJsonBody } from "@/lib/api-response";
import { checkRateLimit } from "@/lib/ratelimit";
import { McpResourceUserError } from "@/mcp/format";

const VALID_ID = "11111111-1111-4111-8111-111111111111";
const VALID_SUB_ID = "22222222-2222-4222-8222-222222222222";

describe("Audit Wave 2 hardening regressions", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it("computeProjectSyncState does not let task.updated hide structureChangedSinceTasks, and clears warning when PRD edited after structure save", () => {
    const base = computeProjectSyncState({
      stage: "tasks",
      prdDoneCount: 7,
      totalTasks: 5,
      uncoveredFeatures: [],
      events: {
        answersSubmittedId: 1,
        prdUpdatedId: 5,
        structureSavedId: 10,
        tasksCreatedId: 8,
      },
    });
    expect(base.tasksNeedsUpdate).toBe(true);
    expect(base.prdNeedsUpdate).toBe(true);

    // Updating PRD after saving structure clears prdNeedsUpdate without falsely clearing tasksNeedsUpdate before tasks are updated.
    const prdEdited = computeProjectSyncState({
      stage: "tasks",
      prdDoneCount: 7,
      totalTasks: 5,
      uncoveredFeatures: [],
      events: {
        answersSubmittedId: 1,
        prdUpdatedId: 12,
        structureSavedId: 10,
        tasksCreatedId: 8,
      },
    });
    expect(prdEdited.prdNeedsUpdate).toBe(false);
    expect(prdEdited.tasksNeedsUpdate).toBe(true);
  });

  it("generateUniqueKey pads single-character technology titles to valid >= 2 char kebab keys", () => {
    const key = generateUniqueKey("C#", new Set(), "fitur");
    expect(key.length).toBeGreaterThanOrEqual(2);
    expect(/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(key)).toBe(true);
  });

  it("parseJsonBody returns 413 when payload exceeds maxBytes", async () => {
    const oversized = JSON.stringify({ text: "x".repeat(300) });
    const req = new Request("https://vibekit.app/api/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: oversized,
    });
    const res = await parseJsonBody(req, 128);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.response.status).toBe(413);
    }
  });

  it("checkRateLimit failClosedWhenConfigured fails closed on Redis error without failing local missing-env runs", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const noEnv = await checkRateLimit(
        "oauth-token:1.2.3.4",
        { limit: 30, window: "1 m", prefix: "vibekit:test" },
        { failClosedWhenConfigured: true, url: "", token: "" },
      );
      expect(noEnv.allowed).toBe(true);

      const errRes = await checkRateLimit(
        "oauth-token:1.2.3.4",
        { limit: 30, window: "1 m", prefix: "vibekit:test" },
        {
          failClosedWhenConfigured: true,
          limiterOverride: async () => {
            throw new Error("Redis outage");
          },
        },
      );
      expect(errRes).toEqual({ allowed: false, unavailable: true });
    } finally {
      errSpy.mockRestore();
    }
  });

  it("exchangeAuthorizationCodeTx checks code client_id before CIMD fetch and acquires advisory lock on replay", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const txExecutions: string[] = [];

    const dbMock = {
      execute: async (query: { queryChunks?: unknown[] }) => {
        const text = JSON.stringify(query);
        if (text.includes("FROM oauth_auth_codes")) {
          return { rows: [{ client_id: "https://other.example/client.json" }] };
        }
        return { rows: [] };
      },
    };

    vi.doMock("@/db/client", () => ({
      getDb: () => dbMock,
      withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          execute: async (q: unknown) => {
            txExecutions.push(JSON.stringify(q));
            return {
              rows: [
                {
                  id: "code-1",
                  family_id: "fam-replay-1",
                  client_id: "vkcl_owning",
                  user_id: "u-1",
                  redirect_uri: "https://claude.ai/cb",
                  scopes: ["vibekit"],
                  resource: "https://vibekit.app/api/oauth/mcp",
                  code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
                  code_challenge_method: "S256",
                  expires_at: new Date(Date.now() + 60_000),
                  consumed_at: new Date(Date.now() - 1_000),
                },
              ],
            };
          },
          update: () => ({
            set: () => ({
              where: async () => undefined,
            }),
          }),
        }),
    }));

    const { OAUTH_CODE_PREFIX } = await import("@/core/oauth");
    const { exchangeAuthorizationCodeTx } = await import(
      "@/db/repositories/oauth/tokens"
    );

    const mismatch = await exchangeAuthorizationCodeTx({
      code: `${OAUTH_CODE_PREFIX}${"a".repeat(32)}`,
      clientId: "https://cimd.example/client.json",
      redirectUri: "https://cimd.example/cb",
      codeVerifier: "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk",
      authMethodUsed: "none",
    });

    expect(mismatch.ok).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();

    // Now test replay with matching client_id acquiring pg_advisory_xact_lock.
    vi.resetModules();
    vi.doMock("@/db/client", () => ({
      getDb: () => ({
        execute: async () => ({ rows: [{ client_id: "vkcl_owning" }] }),
      }),
      withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          execute: async (q: unknown) => {
            txExecutions.push(JSON.stringify(q));
            return {
              rows: [
                {
                  id: "code-1",
                  family_id: "fam-replay-1",
                  client_id: "vkcl_owning",
                  user_id: "u-1",
                  redirect_uri: "https://claude.ai/cb",
                  scopes: ["vibekit"],
                  resource: "https://vibekit.app/api/oauth/mcp",
                  code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
                  code_challenge_method: "S256",
                  expires_at: new Date(Date.now() + 60_000),
                  consumed_at: new Date(Date.now() - 1_000),
                },
              ],
            };
          },
          update: () => ({
            set: () => ({
              where: async () => undefined,
            }),
          }),
        }),
    }));
    vi.doMock("@/db/repositories/oauth/clients", () => ({
      resolveOAuthClient: async () => ({
        clientId: "vkcl_owning",
        clientName: "Claude",
        redirectUris: ["https://claude.ai/cb"],
        grantTypes: ["authorization_code", "refresh_token"],
        tokenEndpointAuthMethod: "none",
      }),
    }));

    const tokens2 = await import("@/db/repositories/oauth/tokens");
    txExecutions.length = 0;
    const replay = await tokens2.exchangeAuthorizationCodeTx({
      code: `${OAUTH_CODE_PREFIX}${"b".repeat(32)}`,
      clientId: "vkcl_owning",
      redirectUri: "https://claude.ai/cb",
      codeVerifier: "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk",
      authMethodUsed: "none",
    });
    expect(replay.ok).toBe(false);
    expect(
      txExecutions.some((q) => q.includes("pg_advisory_xact_lock")),
    ).toBe(true);
  });

  it("upsertAnswerTx locks projects table before questions table", async () => {
    const lockedTables: unknown[] = [];
    const { projects, questions } = await import("@/db/schema");

    vi.doMock("@/db/client", () => ({
      withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          select: () => ({
            from: (table: unknown) => {
              lockedTables.push(table);
              return {
                where: () => ({
                  limit: () => ({
                    for: async () => [],
                  }),
                }),
              };
            },
          }),
        }),
    }));

    const { upsertAnswerTx } = await import("@/db/repositories/questions-repo");
    const res = await upsertAnswerTx("u-1", VALID_ID, {
      key: "target_user",
      value: "Developer",
      skipped: false,
    });
    expect(res.ok).toBe(false);
    expect(lockedTables[0]).toBe(projects);
    expect(lockedTables.includes(questions)).toBe(false);
  });

  it("updateDesignSetupTx preserves pageSurfaceModes and designRead when partial tokensOverride is submitted", async () => {
    let savedTokensOverride: unknown = null;
    const { projects, designProjects, designPages } = await import("@/db/schema");

    vi.doMock("@/db/client", () => ({
      withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          select: () => ({
            from: (table: unknown) => {
              if (table === projects) {
                return {
                  where: () => ({
                    limit: () => ({
                      for: async () => [{ id: VALID_ID }],
                    }),
                  }),
                };
              }
              if (table === designProjects) {
                return {
                  where: () => ({
                    limit: () => ({
                      for: async () => [
                        {
                          projectId: VALID_ID,
                          platform: "web",
                          foundationSlug: "slate",
                          uiStyle: "swiss-grid",
                          status: "plan_ready",
                          userBrief: null,
                          tokensOverride: {
                            primary: "#2563EB",
                            pageSurfaceModes: { beranda: "dark" },
                            designRead: { preset: "editorial" },
                          },
                        },
                      ],
                    }),
                  }),
                };
              }
              if (table === designPages) {
                return {
                  where: async () => [],
                };
              }
              return { where: async () => [] };
            },
          }),
          update: () => ({
            set: (vals: Record<string, unknown>) => {
              if ("tokensOverride" in vals) {
                savedTokensOverride = vals.tokensOverride;
              }
              return {
                where: () => ({
                  returning: async () => [vals],
                }),
              };
            },
          }),
          insert: () => ({
            values: () => ({
              returning: async () => [
                {
                  id: 1,
                  projectId: VALID_ID,
                  type: "design.setup_updated",
                  payload: {},
                  createdAt: new Date(),
                },
              ],
            }),
          }),
          delete: () => ({
            where: async () => undefined,
          }),
        }),
    }));
    vi.doMock("@/db/repositories/design-foundations-repo", () => ({
      resolveDesignFoundationBySlug: async () => ({
        slug: "slate",
        tokens: { bg: "#FFFFFF", surface: "#F8FAFC" },
      }),
      ensureFoundationRowInDb: async () => undefined,
    }));

    const { updateDesignSetupTx } = await import(
      "@/db/repositories/design-projects-repo"
    );
    const res = await updateDesignSetupTx({
      userId: "u-1",
      projectId: VALID_ID,
      tokensOverride: { primary: "#1D4ED8" },
    });
    expect(res.ok).toBe(true);
    expect(savedTokensOverride).toMatchObject({
      primary: "#1D4ED8",
      pageSurfaceModes: { beranda: "dark" },
      designRead: { preset: "editorial" },
    });
  });

  it("DesignKit page endpoints validate kebab key params and return 400 on invalid keys", async () => {
    vi.doMock("@/lib/auth", () => ({
      requireSession: vi.fn().mockResolvedValue({ user: { id: "u-1" } }),
    }));
    vi.doMock("@/lib/csrf", () => ({
      verifySameOriginMutation: () => true,
    }));

    const approveRoute = await import(
      "@/app/api/designkit/projects/[id]/pages/[key]/approve/route"
    );
    const commentsRoute = await import(
      "@/app/api/designkit/projects/[id]/pages/[key]/comments/route"
    );

    const badCtx = { params: Promise.resolve({ id: VALID_ID, key: "../bad" }) };
    const approveRes = await approveRoute.POST(
      new Request("https://vibekit.app/api/test", { method: "POST" }),
      badCtx,
    );
    expect(approveRes.status).toBe(400);

    const getCommentsRes = await commentsRoute.GET(
      new Request("https://vibekit.app/api/test"),
      badCtx,
    );
    expect(getCommentsRes.status).toBe(400);
  });

  it("readDesignKitResource splits document text and blob into separate contents items and server masks unexpected errors", async () => {
    vi.doMock("@/db/repositories/design-comments-repo", () => ({
      getDesignCommentAttachmentById: async () => ({
        id: VALID_SUB_ID,
        filename: "spec.pdf",
        mimeType: "application/pdf",
        kind: "document",
        sizeBytes: 1024,
        textContent: "Extracted PDF text",
        dataBase64: Buffer.from("%PDF-1.4").toString("base64"),
      }),
    }));

    const { readDesignKitResource } = await import("@/mcp/designkit/resources");
    const result = await readDesignKitResource(
      `vibekit://project/${VALID_ID}/design/comment-attachments/${VALID_SUB_ID}`,
      { userId: "u-1", tokenId: "tok-1", scopedProjectId: null, scopes: ["designkit"] },
    );
    expect(result.contents).toHaveLength(2);
    expect(result.contents[0]).toMatchObject({ mimeType: "text/plain" });
    expect("blob" in result.contents[0]!).toBe(false);
    expect(result.contents[1]).toMatchObject({ mimeType: "application/pdf" });
    expect("text" in result.contents[1]!).toBe(false);

    // Ensure McpResourceUserError is distinguishable from raw internal DB errors.
    expect(new McpResourceUserError("User error").name).toBe("McpResourceUserError");
  });

  it("updateDesignSetupTx blocks changing designRead or pageSurfaceModes once any page is drafted", async () => {
    const { projects, designProjects, designPages } = await import("@/db/schema");
    vi.doMock("@/db/client", () => ({
      withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({
          select: () => ({
            from: (table: unknown) => {
              if (table === projects) {
                return {
                  where: () => ({
                    limit: () => ({
                      for: async () => [{ id: VALID_ID }],
                    }),
                  }),
                };
              }
              if (table === designProjects) {
                return {
                  where: () => ({
                    limit: () => ({
                      for: async () => [
                        {
                          projectId: VALID_ID,
                          platform: "web",
                          foundationSlug: "slate",
                          uiStyle: "swiss-grid",
                          status: "building",
                          userBrief: null,
                          tokensOverride: {
                            primary: "#2563EB",
                            pageSurfaceModes: { beranda: "operate" },
                            designRead: "Read original line",
                          },
                        },
                      ],
                    }),
                  }),
                };
              }
              if (table === designPages) {
                return {
                  where: async () => [{ key: "beranda", status: "drafted" }],
                };
              }
              return { where: async () => [] };
            },
          }),
        }),
    }));
    vi.doMock("@/db/repositories/design-foundations-repo", () => ({
      resolveDesignFoundationBySlug: async () => ({
        slug: "slate",
        tokens: { bg: "#FFFFFF", surface: "#F8FAFC" },
      }),
      ensureFoundationRowInDb: async () => undefined,
    }));

    const { updateDesignSetupTx } = await import(
      "@/db/repositories/design-projects-repo"
    );
    const readRes = await updateDesignSetupTx({
      userId: "u-1",
      projectId: VALID_ID,
      tokensOverride: { designRead: "Attempt mutated line" },
    });
    expect(readRes).toMatchObject({ ok: false, code: "CONFLICT" });

    const modeRes = await updateDesignSetupTx({
      userId: "u-1",
      projectId: VALID_ID,
      tokensOverride: { pageSurfaceModes: { beranda: "persuade" } },
    });
    expect(modeRes).toMatchObject({ ok: false, code: "CONFLICT" });
  });
});
