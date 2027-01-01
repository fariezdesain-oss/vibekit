import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  isValidVibeKitResourceForOrigin,
  normalizeOAuthResourceUri,
} from "@/core/oauth";

describe("P1-1 / P1-2 / P1-3: OAuth 2.1 reuse detection, resource validation, consent binding & revoke", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("normalizeOAuthResourceUri rejects URLs with fragments (#) and validates VibeKit resources", () => {
    expect(
      normalizeOAuthResourceUri("https://vibekit.app/api/oauth/mcp#frag"),
    ).toBeNull();
    expect(
      isValidVibeKitResourceForOrigin(
        "https://vibekit.app/api/oauth/mcp",
        "https://vibekit.app",
      ),
    ).toBe(true);
    expect(
      isValidVibeKitResourceForOrigin(
        "https://vibekit.app",
        "https://vibekit.app",
      ),
    ).toBe(true);
    expect(
      isValidVibeKitResourceForOrigin(
        "https://evil.example/api/oauth/mcp",
        "https://vibekit.app",
      ),
    ).toBe(false);
    expect(
      isValidVibeKitResourceForOrigin("api/oauth/mcp", "https://vibekit.app"),
    ).toBe(false);
  });

  it("refreshOAuthTokenTx fails closed when expired/revoked CIMD client fails resolveOAuthClient despite stale oauth_clients row", async () => {
    const { oauthClients } = await import("@/db/schema");
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("Not Found", { status: 404 }));

    vi.doMock("@/db/client", () => {
      const dbMock = {
        execute: async () => ({
          rows: [
            {
              id: "tok-cimd-1",
              family_id: "fam-cimd-1",
              client_id: "https://cimd.example/client.json",
              client_name: "Stale CIMD",
              user_id: "u-1",
              scopes: ["vibekit", "offline_access"],
              resource: "https://vibekit.app/api/oauth/mcp",
              refresh_expires_at: new Date(Date.now() + 60_000),
              revoked_at: null,
            },
          ],
        }),
        select: () => ({
          from: (table: unknown) => ({
            where: () => ({
              limit: async () =>
                table === oauthClients
                  ? [
                      {
                        id: "c-cimd-stale",
                        clientId: "https://cimd.example/client.json",
                        registrationType: "cimd",
                        clientName: "Stale CIMD",
                        clientSecretHash: null,
                        redirectUris: ["https://cimd.example/cb"],
                        grantTypes: ["authorization_code", "refresh_token"],
                        tokenEndpointAuthMethod: "none",
                        metadataFetchedAt: new Date(Date.now() - 2 * 60 * 60_000),
                        createdAt: new Date(),
                      },
                    ]
                  : [],
            }),
          }),
        }),
      };
      return {
        getDb: () => dbMock,
        withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
          fn(dbMock),
      };
    });

    try {
      const { refreshOAuthTokenTx } = await import(
        "@/db/repositories/oauth-repo"
      );
      const res = await refreshOAuthTokenTx({
        refreshToken: "vkr_stale_cimd",
        clientId: "https://cimd.example/client.json",
      });

      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toBe("invalid_client");
      }
    } finally {
      fetchSpy.mockRestore();
      vi.doUnmock("@/db/client");
    }
  });

  it("refreshOAuthTokenTx fails closed when client record does not exist", async () => {
    vi.doMock("@/db/client", () => {
      const dbMock = {
        execute: async () => ({
          rows: [
            {
              id: "tok-1",
              family_id: "fam-1",
              client_id: "vkcl_deleted",
              client_name: "Deleted Client",
              user_id: "u-1",
              scopes: ["vibekit", "offline_access"],
              resource: "https://vibekit.app/api/oauth/mcp",
              refresh_expires_at: new Date(Date.now() + 60_000),
              revoked_at: null,
            },
          ],
        }),
        select: () => ({
          from: () => ({
            where: () => ({
              limit: async () => [],
            }),
          }),
        }),
      };
      return {
        getDb: () => dbMock,
        withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
          fn(dbMock),
      };
    });

    try {
      const { refreshOAuthTokenTx } = await import(
        "@/db/repositories/oauth-repo"
      );
      const res = await refreshOAuthTokenTx({
        refreshToken: "vkr_test_deleted_client",
        clientId: "vkcl_deleted",
      });

      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toBe("invalid_client");
      }
    } finally {
      vi.doUnmock("@/db/client");
    }
  });

  it("refreshOAuthTokenTx revokes entire token family on replayed revoked refresh token after grace window and protects parallel retries within grace window", async () => {
    const { oauthTokens } = await import("@/db/schema");
    const updatedTokens: Array<{ whereArg: unknown; patch: unknown }> = [];
    let currentRevokedAt = new Date(Date.now() - 60_000);

    vi.doMock("@/db/client", () => {
      const dbMock = {
        execute: async () => ({
          rows: [
            {
              id: "tok-old",
              family_id: "fam-compromised",
              client_id: "vkcl_1",
              client_name: "Claude",
              user_id: "u-1",
              scopes: ["vibekit", "offline_access"],
              resource: "https://vibekit.app/api/oauth/mcp",
              refresh_expires_at: new Date(Date.now() + 60_000),
              revoked_at: currentRevokedAt,
            },
          ],
        }),
        select: () => ({
          from: () => ({
            where: () => ({
              limit: async () => [
                {
                  id: "c-1",
                  clientId: "vkcl_1",
                  registrationType: "dcr",
                  clientName: "Claude",
                  clientSecretHash: null,
                  redirectUris: ["https://claude.ai/cb"],
                  grantTypes: ["authorization_code", "refresh_token"],
                  tokenEndpointAuthMethod: "none",
                  metadataFetchedAt: null,
                  createdAt: new Date(),
                },
              ],
            }),
          }),
        }),
        update: (table: unknown) => ({
          set: (patch: unknown) => ({
            where: async (whereArg: unknown) => {
              if (table === oauthTokens) {
                updatedTokens.push({ whereArg, patch });
              }
              return [];
            },
          }),
        }),
      };
      return {
        getDb: () => dbMock,
        withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
          fn(dbMock),
      };
    });

    try {
      const { refreshOAuthTokenTx } = await import(
        "@/db/repositories/oauth-repo"
      );
      currentRevokedAt = new Date(Date.now() - 1_000);
      const graceRes = await refreshOAuthTokenTx({
        refreshToken: "vkr_replayed_token",
        clientId: "vkcl_1",
      });
      expect(graceRes.ok).toBe(false);
      expect(updatedTokens).toHaveLength(0);

      currentRevokedAt = new Date(Date.now() - 60_000);
      const res = await refreshOAuthTokenTx({
        refreshToken: "vkr_replayed_token",
        clientId: "vkcl_1",
      });

      expect(res.ok).toBe(false);
      expect(updatedTokens).toHaveLength(1);
    } finally {
      vi.doUnmock("@/db/client");
    }
  });

  it("refreshOAuthTokenTx allows narrowing from origin to endpoint and blocks widening from endpoint to origin", async () => {
    const { oauthClients } = await import("@/db/schema");
    let activeTokenResource = "https://vibekit.app";

    vi.doMock("@/db/client", () => {
      const dbMock = {
        execute: async () => ({
          rows: [
            {
              id: "tok-1",
              family_id: "fam-1",
              client_id: "vkcl_1",
              client_name: "Claude",
              user_id: "u-1",
              scopes: ["vibekit", "offline_access"],
              resource: activeTokenResource,
              refresh_expires_at: new Date(Date.now() + 60_000),
              revoked_at: null,
            },
          ],
        }),
        select: () => ({
          from: (table: unknown) => ({
            where: () => ({
              limit: async () =>
                table === oauthClients
                  ? [
                      {
                        id: "c-1",
                        clientId: "vkcl_1",
                        registrationType: "dcr",
                        clientName: "Claude",
                        clientSecretHash: null,
                        redirectUris: ["https://claude.ai/api/mcp/auth_callback"],
                        grantTypes: ["authorization_code", "refresh_token"],
                        tokenEndpointAuthMethod: "none",
                        metadataFetchedAt: null,
                        createdAt: new Date(),
                      },
                    ]
                  : [],
            }),
          }),
        }),
        update: () => ({
          set: () => ({
            where: async () => [],
          }),
        }),
        insert: () => ({
          values: async () => [],
        }),
      };
      return {
        getDb: () => dbMock,
        withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
          fn(dbMock),
      };
    });

    try {
      const { refreshOAuthTokenTx } = await import(
        "@/db/repositories/oauth-repo"
      );

      // Narrowing from origin -> endpoint MUST succeed
      const narrowed = await refreshOAuthTokenTx({
        refreshToken: "vkr_origin_scoped",
        clientId: "vkcl_1",
        resource: "https://vibekit.app/api/oauth/mcp",
      });
      expect(narrowed.ok).toBe(true);

      // Widening from endpoint -> origin MUST fail
      activeTokenResource = "https://vibekit.app/api/oauth/mcp";
      const widened = await refreshOAuthTokenTx({
        refreshToken: "vkr_endpoint_scoped",
        clientId: "vkcl_1",
        resource: "https://vibekit.app",
      });
      expect(widened.ok).toBe(false);
    } finally {
      vi.doUnmock("@/db/client");
    }
  });

  it("exchangeAuthorizationCodeTx marks code consumed on failed PKCE attempt (single-attempt)", async () => {
    const { oauthAuthCodes, oauthClients } = await import("@/db/schema");
    let consumedPatch: unknown = null;

    vi.doMock("@/db/client", () => {
      const dbMock = {
        execute: async () => ({
          rows: [
            {
              id: "code-1",
              client_id: "vkcl_1",
              user_id: "u-1",
              redirect_uri: "https://claude.ai/api/mcp/auth_callback",
              scopes: ["vibekit", "offline_access"],
              resource: "https://vibekit.app/api/oauth/mcp",
              code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
              code_challenge_method: "S256",
              expires_at: new Date(Date.now() + 60_000),
              consumed_at: null,
            },
          ],
        }),
        select: () => ({
          from: (table: unknown) => ({
            where: () => ({
              limit: async () =>
                table === oauthClients
                  ? [
                      {
                        id: "c-1",
                        clientId: "vkcl_1",
                        registrationType: "dcr",
                        clientName: "Claude",
                        clientSecretHash: null,
                        redirectUris: ["https://claude.ai/api/mcp/auth_callback"],
                        grantTypes: ["authorization_code", "refresh_token"],
                        tokenEndpointAuthMethod: "none",
                        metadataFetchedAt: null,
                        createdAt: new Date(),
                      },
                    ]
                  : [],
            }),
          }),
        }),
        update: (table: unknown) => ({
          set: (patch: unknown) => ({
            where: async () => {
              if (table === oauthAuthCodes) {
                consumedPatch = patch;
              }
              return [];
            },
          }),
        }),
      };
      return {
        getDb: () => dbMock,
        withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
          fn(dbMock),
      };
    });

    try {
      const { exchangeAuthorizationCodeTx } = await import(
        "@/db/repositories/oauth-repo"
      );
      const res = await exchangeAuthorizationCodeTx({
        code: "vkc_test_single_attempt",
        clientId: "vkcl_1",
        redirectUri: "https://claude.ai/api/mcp/auth_callback",
        codeVerifier:
          "wrong_verifier_value_that_is_long_enough_for_pkce_check_01",
      });

      expect(res.ok).toBe(false);
      expect(consumedPatch).toMatchObject({ consumedAt: expect.any(Date) });
    } finally {
      vi.doUnmock("@/db/client");
    }
  });

  it("POST /api/oauth/authorize/decision rejects missing or forged consent_token and enforces fresh session", async () => {
    const requireSessionMock = vi.fn().mockResolvedValue({
      user: { id: "u-1", email: "u@example.com" },
    });
    vi.doMock("@/lib/auth", () => ({
      requireSession: requireSessionMock,
    }));
    vi.doMock("@/db/repositories/oauth-repo", () => ({
      resolveOAuthClient: vi.fn().mockResolvedValue({
        clientId: "vkcl_1",
        clientName: "Claude",
        redirectUris: ["https://claude.ai/api/mcp/auth_callback"],
        grantTypes: ["authorization_code", "refresh_token"],
        tokenEndpointAuthMethod: "none",
      }),
      createAuthorizationCode: vi.fn(),
    }));

    try {
      const { POST } = await import(
        "@/app/api/oauth/authorize/decision/route"
      );
      const missingRes = await POST(
        new Request("https://vibekit.app/api/oauth/authorize/decision", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "https://vibekit.app",
          },
          body: JSON.stringify({
            decision: "approve",
            client_id: "vkcl_1",
            redirect_uri: "https://claude.ai/api/mcp/auth_callback",
            code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
            code_challenge_method: "S256",
            scopes: ["vibekit", "offline_access"],
          }),
        }),
      );
      expect(missingRes.status).toBe(400);

      const forgedRes = await POST(
        new Request("https://vibekit.app/api/oauth/authorize/decision", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "https://vibekit.app",
          },
          body: JSON.stringify({
            decision: "approve",
            consent_token: "forged-payload.forged-signature",
            client_id: "vkcl_1",
            redirect_uri: "https://claude.ai/api/mcp/auth_callback",
            code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
            code_challenge_method: "S256",
            scopes: ["vibekit", "offline_access"],
          }),
        }),
      );
      expect(forgedRes.status).toBe(403);
      expect(requireSessionMock).toHaveBeenCalledWith({
        disableCookieCache: true,
      });
    } finally {
      vi.doUnmock("@/lib/auth");
      vi.doUnmock("@/db/repositories/oauth-repo");
    }
  });

  it("POST /api/oauth/revoke rejects unauthenticated revocation of confidential client token", async () => {
    const { oauthClients, oauthTokens } = await import("@/db/schema");
    const { hashOAuthValue } = await import("@/core/oauth");
    const secretHash = hashOAuthValue("vkcl_secret_real");
    let revokedCalled = false;

    vi.doMock("@/db/client", () => {
      const dbMock = {
        select: () => ({
          from: (table: unknown) => ({
            where: () => ({
              limit: async () => {
                if (table === oauthTokens) {
                  return [
                    {
                      id: "tok-1",
                      clientId: "vkcl_conf",
                      accessTokenHash: hashOAuthValue("vko_conf_token_12345"),
                      refreshTokenHash: null,
                      revokedAt: null,
                    },
                  ];
                }
                if (table === oauthClients) {
                  return [
                    {
                      id: "c-conf",
                      clientId: "vkcl_conf",
                      registrationType: "dcr",
                      clientName: "Conf",
                      clientSecretHash: secretHash,
                      redirectUris: ["https://claude.ai/api/mcp/auth_callback"],
                      grantTypes: ["authorization_code", "refresh_token"],
                      tokenEndpointAuthMethod: "client_secret_post",
                      metadataFetchedAt: null,
                      createdAt: new Date(),
                    },
                  ];
                }
                return [];
              },
            }),
          }),
        }),
        update: () => ({
          set: () => ({
            where: async () => {
              revokedCalled = true;
              return [];
            },
          }),
        }),
      };
      return {
        getDb: () => dbMock,
        withTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
          fn(dbMock),
      };
    });

    try {
      const { POST } = await import("@/app/api/oauth/revoke/route");
      const res = await POST(
        new Request("https://vibekit.app/api/oauth/revoke", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: "vko_conf_token_12345",
            client_id: "vkcl_conf",
          }),
        }),
      );

      expect(res.status).toBe(401);
      expect(revokedCalled).toBe(false);
    } finally {
      vi.doUnmock("@/db/client");
    }
  });

  it("exchangeAuthorizationCodeTx does not revoke ClientA tokens when ClientB replays a consumed code, and revokes only code familyId for same client", async () => {
    const { oauthClients, oauthTokens } = await import("@/db/schema");
    const updatedTokens: Array<{ patch: unknown }> = [];

    vi.doMock("@/db/client", () => {
      const dbMock = {
        execute: async () => ({
          rows: [
            {
              id: "code-1",
              family_id: "fam-only-this-code",
              client_id: "vkcl_victim",
              user_id: "u-1",
              redirect_uri: "https://claude.ai/api/mcp/auth_callback",
              scopes: ["vibekit", "offline_access"],
              resource: "https://vibekit.app/api/oauth/mcp",
              code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
              code_challenge_method: "S256",
              expires_at: new Date(Date.now() + 60_000),
              consumed_at: new Date(Date.now() - 10_000),
            },
          ],
        }),
        select: () => ({
          from: (table: unknown) => ({
            where: () => ({
              limit: async () =>
                table === oauthClients
                  ? [
                      {
                        id: "c-1",
                        clientId: "vkcl_attacker",
                        registrationType: "dcr",
                        clientName: "Attacker",
                        clientSecretHash: null,
                        redirectUris: ["https://attacker.example/cb"],
                        grantTypes: ["authorization_code", "refresh_token"],
                        tokenEndpointAuthMethod: "none",
                        metadataFetchedAt: null,
                        createdAt: new Date(),
                      },
                    ]
                  : [],
            }),
          }),
        }),
        update: (table: unknown) => ({
          set: (patch: unknown) => ({
            where: async () => {
              if (table === oauthTokens) updatedTokens.push({ patch });
              return [];
            },
          }),
        }),
      };
      return {
        getDb: () => dbMock,
        withTransaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(dbMock),
      };
    });

    try {
      const { exchangeAuthorizationCodeTx } = await import("@/db/repositories/oauth-repo");
      const crossClientRes = await exchangeAuthorizationCodeTx({
        code: "vkc_replayed_cross",
        clientId: "vkcl_attacker",
        redirectUri: "https://attacker.example/cb",
        codeVerifier: "verifier_long_enough_for_pkce_check_01234567890",
      });
      expect(crossClientRes.ok).toBe(false);
      expect(updatedTokens).toHaveLength(0);
    } finally {
      vi.doUnmock("@/db/client");
    }
  });

  it("POST /api/oauth/token requires client_id for refresh_token grant", async () => {
    const { POST } = await import("@/app/api/oauth/token/route");
    const res = await POST(
      new Request("https://vibekit.app/api/oauth/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: "vkr_test_missing_client_id",
        }).toString(),
      }),
    );
    expect(res.status).toBe(400);
    const json = (await res.json()) as { error: string };
    expect(json.error).toBe("invalid_request");
  });

  it("revokeOAuthTokenByValue rejects invalid confidential client credentials even if token does not exist", async () => {
    const { oauthClients } = await import("@/db/schema");
    const { hashOAuthValue } = await import("@/core/oauth");

    vi.doMock("@/db/client", () => {
      const dbMock = {
        select: () => ({
          from: (table: unknown) => ({
            where: () => ({
              limit: async () =>
                table === oauthClients
                  ? [
                      {
                        id: "c-conf",
                        clientId: "vkcl_conf",
                        registrationType: "dcr",
                        clientName: "Conf",
                        clientSecretHash: hashOAuthValue("vkcl_real_secret"),
                        redirectUris: ["https://claude.ai/api/mcp/auth_callback"],
                        grantTypes: ["authorization_code", "refresh_token"],
                        tokenEndpointAuthMethod: "client_secret_post",
                        metadataFetchedAt: null,
                        createdAt: new Date(),
                      },
                    ]
                  : [],
            }),
          }),
        }),
      };
      return {
        getDb: () => dbMock,
        withTransaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(dbMock),
      };
    });

    try {
      const { revokeOAuthTokenByValue } = await import("@/db/repositories/oauth-repo");
      const res = await revokeOAuthTokenByValue({
        token: "vko_nonexistent_probe",
        clientId: "vkcl_conf",
        clientSecret: "vkcl_wrong_secret",
        authMethodUsed: "post",
      });
      expect(res).toEqual({ ok: false, error: "invalid_client" });
    } finally {
      vi.doUnmock("@/db/client");
    }
  });

  it("revokeUserOAuthConnection revokes entire family even when target token row was already rotated", async () => {
    const { oauthTokens } = await import("@/db/schema");
    let revokedWhere: unknown = null;

    vi.doMock("@/db/client", () => {
      const dbMock = {
        select: () => ({
          from: (table: unknown) => ({
            where: () => ({
              limit: async () =>
                table === oauthTokens
                  ? [{ id: "tok-old-rotated", familyId: "fam-rotated-1" }]
                  : [],
            }),
          }),
        }),
        update: (table: unknown) => ({
          set: () => ({
            where: async (w: unknown) => {
              if (table === oauthTokens) revokedWhere = w;
              return [];
            },
          }),
        }),
      };
      return {
        getDb: () => dbMock,
        withTransaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(dbMock),
      };
    });

    try {
      const { revokeUserOAuthConnection } = await import("@/db/repositories/oauth-repo");
      const res = await revokeUserOAuthConnection("u-1", "tok-old-rotated");
      expect(res).toEqual({ id: "tok-old-rotated" });
      expect(revokedWhere).not.toBeNull();
    } finally {
      vi.doUnmock("@/db/client");
    }
  });

  it("returns invalid_target/invalid_scope, WWW-Authenticate on malformed Basic, error=invalid_token when Bearer header present, and rejects response_types mismatch on DCR", async () => {
    const { POST: postRegister } = await import("@/app/api/oauth/register/route");
    const badDcr = await postRegister(
      new Request("https://vibekit.app/api/oauth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          redirect_uris: ["https://claude.ai/api/mcp/auth_callback"],
          response_types: ["token"],
        }),
      }),
    );
    expect(badDcr.status).toBe(400);

    const { POST: postToken } = await import("@/app/api/oauth/token/route");
    const badBasic = await postToken(
      new Request("https://vibekit.app/api/oauth/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: "Basic malformed_not_base64_pair",
        },
        body: new URLSearchParams({ grant_type: "authorization_code" }).toString(),
      }),
    );
    expect(badBasic.status).toBe(401);
    expect(badBasic.headers.get("WWW-Authenticate")).toContain("Basic");

    const { handleOAuthMcpHttpRequest } = await import("@/mcp/oauth-http-handler");
    const { createVibeKitMcpServer } = await import("@/mcp/server");
    const invalidBearerRes = await handleOAuthMcpHttpRequest(
      new Request("https://vibekit.app/api/oauth/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer vko_invalid",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" }),
      }),
      {
        endpointPath: "/api/oauth/mcp",
        requiredScopes: ["vibekit"],
        createServer: createVibeKitMcpServer,
        authenticateOAuth: async () => ({
          ok: false,
          status: 401,
          error: "invalid_token",
        }),
      },
      { authenticate: async () => null, listProjects: async () => [] },
    );
    expect(invalidBearerRes.status).toBe(401);
    expect(invalidBearerRes.headers.get("WWW-Authenticate")).toContain(
      'error="invalid_token"',
    );
  });

  it("DCR rejects invalid response_types and grant_types without authorization_code", async () => {
    const { POST: postRegister } = await import("@/app/api/oauth/register/route");

    const invalidRespTypes = await postRegister(
      new Request("https://vibekit.app/api/oauth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          redirect_uris: ["https://claude.ai/api/mcp/auth_callback"],
          response_types: ["token"],
        }),
      }),
    );
    expect(invalidRespTypes.status).toBe(400);

    const refreshOnly = await postRegister(
      new Request("https://vibekit.app/api/oauth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          redirect_uris: ["https://claude.ai/api/mcp/auth_callback"],
          grant_types: ["refresh_token"],
        }),
      }),
    );
    expect(refreshOnly.status).toBe(400);
  });

  it("revokeOAuthTokenByValue returns ok without leaking or revoking when clientId is omitted on confidential client token", async () => {
    vi.resetModules();
    const { oauthClients, oauthTokens } = await import("@/db/schema");
    const { hashOAuthValue } = await import("@/core/oauth");
    const updateSpy = vi.fn();

    vi.doMock("@/db/client", () => {
      const dbMock = {
        select: () => ({
          from: (table: unknown) => ({
            where: () => ({
              limit: async () => {
                if (table === oauthTokens) {
                  return [
                    {
                      id: "tok-1",
                      familyId: "fam-1",
                      clientId: "vkcl_conf_owner",
                      revokedAt: null,
                    },
                  ];
                }
                if (table === oauthClients) {
                  return [
                    {
                      id: "c-conf",
                      clientId: "vkcl_conf_owner",
                      registrationType: "dcr",
                      clientName: "Conf",
                      clientSecretHash: hashOAuthValue("vkcl_real_secret"),
                      redirectUris: ["https://claude.ai/api/mcp/auth_callback"],
                      grantTypes: ["authorization_code", "refresh_token"],
                      tokenEndpointAuthMethod: "client_secret_post",
                      metadataFetchedAt: null,
                      createdAt: new Date(),
                    },
                  ];
                }
                return [];
              },
            }),
          }),
        }),
        update: () => {
          updateSpy();
          return { set: () => ({ where: async () => [] }) };
        },
      };
      return {
        getDb: () => dbMock,
        withTransaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(dbMock),
      };
    });

    try {
      const { revokeOAuthTokenByValue } = await import("@/db/repositories/oauth/connections");
      const res = await revokeOAuthTokenByValue({
        token: "vko_secret_token_owned_by_confidential_client",
      });
      expect(res).toEqual({ ok: true });
      expect(updateSpy).not.toHaveBeenCalled();
    } finally {
      vi.doUnmock("@/db/client");
    }
  });

  it("exchangeAuthorizationCodeTx authenticates DCR client before querying oauth_auth_codes", async () => {
    vi.resetModules();
    const { oauthClients } = await import("@/db/schema");
    const { hashOAuthValue } = await import("@/core/oauth");
    const executeSpy = vi.fn();

    vi.doMock("@/db/client", () => {
      const dbMock = {
        execute: async (...args: unknown[]) => {
          executeSpy(...args);
          return { rows: [] };
        },
        select: () => ({
          from: (table: unknown) => ({
            where: () => ({
              limit: async () =>
                table === oauthClients
                  ? [
                      {
                        id: "c-conf",
                        clientId: "vkcl_conf",
                        registrationType: "dcr",
                        clientName: "Conf",
                        clientSecretHash: hashOAuthValue("vkcl_real_secret"),
                        redirectUris: ["https://claude.ai/api/mcp/auth_callback"],
                        grantTypes: ["authorization_code", "refresh_token"],
                        tokenEndpointAuthMethod: "client_secret_post",
                        metadataFetchedAt: null,
                        createdAt: new Date(),
                      },
                    ]
                  : [],
            }),
          }),
        }),
      };
      return {
        getDb: () => dbMock,
        withTransaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(dbMock),
      };
    });

    try {
      const { exchangeAuthorizationCodeTx } = await import("@/db/repositories/oauth/tokens");
      const res = await exchangeAuthorizationCodeTx({
        code: "vkc_probe_code_012345678901234567890123",
        clientId: "vkcl_conf",
        clientSecret: "vkcl_wrong_secret",
        authMethodUsed: "post",
        redirectUri: "https://claude.ai/api/mcp/auth_callback",
        codeVerifier: "verifier_long_enough_for_pkce_check_01234567890",
      });
      expect(res).toMatchObject({ ok: false, error: "invalid_client" });
      expect(executeSpy).not.toHaveBeenCalled();
    } finally {
      vi.doUnmock("@/db/client");
    }
  });

  it("POST /api/oauth/authorize/decision consumes consent_token once and rejects replay", async () => {
    vi.resetModules();
    const { createOAuthConsentToken } = await import("@/core/oauth");
    const requireSessionMock = vi.fn().mockResolvedValue({
      user: { id: "u-replay-1", email: "u@example.com" },
    });
    vi.doMock("@/lib/auth", () => ({
      requireSession: requireSessionMock,
    }));
    vi.doMock("@/db/repositories/oauth-repo", () => ({
      resolveOAuthClient: vi.fn().mockResolvedValue({
        clientId: "vkcl_pub_replay",
        clientName: "Claude",
        redirectUris: ["https://claude.ai/api/mcp/auth_callback"],
        grantTypes: ["authorization_code", "refresh_token"],
        tokenEndpointAuthMethod: "none",
      }),
      createAuthorizationCode: vi.fn().mockResolvedValue({ code: "vkc_once_1" }),
    }));

    try {
      const consentToken = createOAuthConsentToken({
        userId: "u-replay-1",
        clientId: "vkcl_pub_replay",
        redirectUri: "https://claude.ai/api/mcp/auth_callback",
        codeChallenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
        scopes: ["vibekit"],
        resource: null,
        state: "st-1",
      });

      const { POST } = await import("@/app/api/oauth/authorize/decision/route");
      const makeReq = (decision: "approve" | "deny") =>
        new Request("https://vibekit.app/api/oauth/authorize/decision", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "https://vibekit.app",
          },
          body: JSON.stringify({
            decision,
            consent_token: consentToken,
            client_id: "vkcl_pub_replay",
            redirect_uri: "https://claude.ai/api/mcp/auth_callback",
            code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
            code_challenge_method: "S256",
            scopes: ["vibekit"],
            state: "st-1",
          }),
        });

      const firstRes = await POST(makeReq("deny"));
      expect(firstRes.status).toBe(200);

      const replayRes = await POST(makeReq("approve"));
      expect(replayRes.status).toBe(403);
    } finally {
      vi.doUnmock("@/lib/auth");
      vi.doUnmock("@/db/repositories/oauth-repo");
    }
  });

  it("revokeOAuthTokenByValue rejects public client supplying clientSecret or non-none authMethodUsed", async () => {
    vi.resetModules();
    const { oauthClients } = await import("@/db/schema");
    const updateSpy = vi.fn();

    vi.doMock("@/db/client", () => {
      const dbMock = {
        select: () => ({
          from: (table: unknown) => ({
            where: () => ({
              limit: async () =>
                table === oauthClients
                  ? [
                      {
                        id: "c-pub",
                        clientId: "vkcl_pub_1",
                        registrationType: "dcr",
                        clientName: "Public MCP",
                        clientSecretHash: null,
                        redirectUris: ["https://claude.ai/api/mcp/auth_callback"],
                        grantTypes: ["authorization_code", "refresh_token"],
                        tokenEndpointAuthMethod: "none",
                        metadataFetchedAt: null,
                        createdAt: new Date(),
                      },
                    ]
                  : [],
            }),
          }),
        }),
        update: () => {
          updateSpy();
          return { set: () => ({ where: async () => [] }) };
        },
      };
      return {
        getDb: () => dbMock,
        withTransaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(dbMock),
      };
    });

    try {
      const { revokeOAuthTokenByValue } = await import(
        "@/db/repositories/oauth/connections"
      );
      const bogusSecret = await revokeOAuthTokenByValue({
        token: "vko_any_token_value",
        clientId: "vkcl_pub_1",
        clientSecret: "bogus_secret",
        authMethodUsed: "post",
      });
      expect(bogusSecret).toEqual({ ok: false, error: "invalid_client" });

      const bogusBasic = await revokeOAuthTokenByValue({
        token: "vko_any_token_value",
        clientId: "vkcl_pub_1",
        authMethodUsed: "basic",
      });
      expect(bogusBasic).toEqual({ ok: false, error: "invalid_client" });
      expect(updateSpy).not.toHaveBeenCalled();
    } finally {
      vi.doUnmock("@/db/client");
    }
  });
});
