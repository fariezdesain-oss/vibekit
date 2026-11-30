import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  computePkceS256Challenge,
  createOAuthConsentToken,
} from "@/core/oauth";
import {
  oauthAuthCodes,
  oauthClients,
  oauthTokens,
  projects,
} from "@/db/schema";

interface ClientRow {
  id: string;
  clientId: string;
  registrationType: "dcr" | "cimd";
  clientName: string;
  clientSecretHash: string | null;
  redirectUris: string[];
  grantTypes: string[];
  tokenEndpointAuthMethod: string;
  metadataFetchedAt: Date | null;
  createdAt: Date;
}

interface AuthCodeRow {
  id: string;
  codeHash: string;
  clientId: string;
  userId: string;
  redirectUri: string;
  scopes: string[];
  resource: string | null;
  codeChallenge: string;
  codeChallengeMethod: string;
  expiresAt: Date;
  consumedAt: Date | null;
  createdAt: Date;
}

interface TokenRow {
  id: string;
  familyId: string;
  clientId: string;
  clientName: string;
  userId: string;
  accessTokenHash: string;
  refreshTokenHash: string | null;
  scopes: string[];
  resource: string | null;
  accessExpiresAt: Date;
  refreshExpiresAt: Date | null;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}

const memStore = vi.hoisted(() => ({
  clients: [] as ClientRow[],
  codes: [] as AuthCodeRow[],
  tokens: [] as TokenRow[],
  sessionUser: {
    id: "user-oauth-1",
    email: "user@example.com",
    name: "Tester",
  } as { id: string; email: string; name: string } | null,
}));

const { mockDbObj } = vi.hoisted(() => {
  function extractStringsFromParam(node: unknown, out: string[] = []): string[] {
    if (typeof node === "string") {
      out.push(node);
      return out;
    }
    if (!node || typeof node !== "object") return out;
    const obj = node as Record<string, unknown>;
    if ("value" in obj && typeof obj.value === "string") {
      out.push(obj.value);
    }
    if ("queryChunks" in obj && Array.isArray(obj.queryChunks)) {
      for (const chunk of obj.queryChunks) {
        extractStringsFromParam(chunk, out);
      }
    }
    if ("chunks" in obj && Array.isArray(obj.chunks)) {
      for (const chunk of obj.chunks) {
        extractStringsFromParam(chunk, out);
      }
    }
    return out;
  }

  const dbApi = {
    select: () => ({
      from: (table: unknown) => ({
        where: (cond: unknown) => {
          const strs = extractStringsFromParam(cond);
          const executeRows = () => {
            if (table === oauthClients) {
              return memStore.clients.filter((c) => strs.includes(c.clientId));
            }
            if (table === oauthTokens) {
              return memStore.tokens.filter((t) =>
                strs.some((s) => t.accessTokenHash === s || t.userId === s),
              );
            }
            if (table === projects) {
              return [];
            }
            return [];
          };
          return {
            limit: async (n: number) => executeRows().slice(0, n),
            orderBy: async () => executeRows(),
          };
        },
      }),
    }),
    insert: (table: unknown) => ({
      values: (vals: Record<string, unknown>) => {
        const now = new Date();
        if (table === oauthClients) {
          const row: ClientRow = {
            id: `client-${memStore.clients.length + 1}`,
            clientId: String(vals.clientId),
            registrationType: (vals.registrationType as "dcr" | "cimd") ?? "dcr",
            clientName: String(vals.clientName),
            clientSecretHash: (vals.clientSecretHash as string | null) ?? null,
            redirectUris: (vals.redirectUris as string[]) ?? [],
            grantTypes: (vals.grantTypes as string[]) ?? [
              "authorization_code",
              "refresh_token",
            ],
            tokenEndpointAuthMethod: String(
              vals.tokenEndpointAuthMethod ?? "none",
            ),
            metadataFetchedAt: (vals.metadataFetchedAt as Date | null) ?? null,
            createdAt: now,
          };
          memStore.clients.push(row);
          return {
            returning: async () => [row],
            onConflictDoUpdate: () => ({ returning: async () => [row] }),
          };
        }
        if (table === oauthAuthCodes) {
          const row: AuthCodeRow = {
            id: `code-${memStore.codes.length + 1}`,
            codeHash: String(vals.codeHash),
            clientId: String(vals.clientId),
            userId: String(vals.userId),
            redirectUri: String(vals.redirectUri),
            scopes: (vals.scopes as string[]) ?? [],
            resource: (vals.resource as string | null) ?? null,
            codeChallenge: String(vals.codeChallenge),
            codeChallengeMethod: String(vals.codeChallengeMethod ?? "S256"),
            expiresAt: vals.expiresAt as Date,
            consumedAt: null,
            createdAt: now,
          };
          memStore.codes.push(row);
          return { returning: async () => [row] };
        }
        if (table === oauthTokens) {
          const row: TokenRow = {
            id: `tok-${memStore.tokens.length + 1}`,
            familyId: String(vals.familyId ?? "fam-1"),
            clientId: String(vals.clientId),
            clientName: String(vals.clientName),
            userId: String(vals.userId),
            accessTokenHash: String(vals.accessTokenHash),
            refreshTokenHash: (vals.refreshTokenHash as string | null) ?? null,
            scopes: (vals.scopes as string[]) ?? [],
            resource: (vals.resource as string | null) ?? null,
            accessExpiresAt: vals.accessExpiresAt as Date,
            refreshExpiresAt: (vals.refreshExpiresAt as Date | null) ?? null,
            lastUsedAt: null,
            revokedAt: null,
            createdAt: now,
          };
          memStore.tokens.push(row);
          return { returning: async () => [row] };
        }
        return { returning: async () => [] };
      },
    }),
    update: (table: unknown) => ({
      set: (patch: Record<string, unknown>) => ({
        where: (cond: unknown) => {
          const strs = extractStringsFromParam(cond);
          if (table === oauthAuthCodes) {
            for (const c of memStore.codes) {
              if (strs.includes(c.id)) {
                Object.assign(c, patch);
              }
            }
            return { returning: async () => [] };
          }
          if (table === oauthTokens) {
            const updated: TokenRow[] = [];
            for (const t of memStore.tokens) {
              const matches =
                strs.includes(t.id) ||
                strs.includes(t.familyId) ||
                strs.includes(t.accessTokenHash) ||
                (t.refreshTokenHash && strs.includes(t.refreshTokenHash)) ||
                (strs.includes(t.clientId) && strs.includes(t.userId));
              if (matches) {
                Object.assign(t, patch);
                updated.push(t);
              }
            }
            return { returning: async () => updated };
          }
          return { returning: async () => [] };
        },
      }),
    }),
    execute: async (queryObj: unknown) => {
      const strs = extractStringsFromParam(queryObj);
      const foundCode = memStore.codes.find((c) => strs.includes(c.codeHash));
      if (foundCode) {
        return {
          rows: [
            {
              id: foundCode.id,
              client_id: foundCode.clientId,
              user_id: foundCode.userId,
              redirect_uri: foundCode.redirectUri,
              scopes: foundCode.scopes,
              resource: foundCode.resource,
              code_challenge: foundCode.codeChallenge,
              code_challenge_method: foundCode.codeChallengeMethod,
              expires_at: foundCode.expiresAt,
              consumed_at: foundCode.consumedAt,
            },
          ],
        };
      }
      const foundToken = memStore.tokens.find(
        (t) => t.refreshTokenHash && strs.includes(t.refreshTokenHash),
      );
      if (foundToken) {
        return {
          rows: [
            {
              id: foundToken.id,
              family_id: foundToken.familyId,
              client_id: foundToken.clientId,
              client_name: foundToken.clientName,
              user_id: foundToken.userId,
              scopes: foundToken.scopes,
              resource: foundToken.resource,
              refresh_expires_at: foundToken.refreshExpiresAt,
              revoked_at: foundToken.revokedAt,
            },
          ],
        };
      }
      return { rows: [] };
    },
  };
  return { mockDbObj: dbApi };
});

vi.mock("@/db/client", () => ({
  getDb: () => mockDbObj,
  withTransaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(mockDbObj),
}));

vi.mock("@/lib/auth", () => ({
  requireSession: async () =>
    memStore.sessionUser ? { user: memStore.sessionUser } : null,
}));

import { GET as getAuthServerMeta } from "@/app/.well-known/oauth-authorization-server/route";
import { GET as getAllPrm } from "@/app/.well-known/oauth-protected-resource/api/oauth/all/mcp/route";
import { GET as getOpenIdMeta } from "@/app/.well-known/openid-configuration/route";
import { POST as postAllMcp, OPTIONS as optionsAllMcp } from "@/app/api/oauth/all/mcp/route";
import { POST as postDecision } from "@/app/api/oauth/authorize/decision/route";
import { POST as postDesignKitMcp } from "@/app/api/oauth/designkit/mcp/route";
import { POST as postVibeKitMcp } from "@/app/api/oauth/mcp/route";
import { POST as postRegister } from "@/app/api/oauth/register/route";
import { POST as postRevoke } from "@/app/api/oauth/revoke/route";
import { POST as postToken } from "@/app/api/oauth/token/route";
import { handleMcpHttpRequest } from "@/mcp/http-handler";

const ORIGIN = "https://vibekit-tunnel.trycloudflare.com";
const PROXY_HEADERS = {
  "x-forwarded-proto": "https",
  "x-forwarded-host": "vibekit-tunnel.trycloudflare.com",
};

describe("MCP OAuth 2.1 end-to-end flow for Claude & ChatGPT", () => {
  beforeEach(() => {
    memStore.clients = [];
    memStore.codes = [];
    memStore.tokens = [];
    memStore.sessionUser = {
      id: "user-oauth-1",
      email: "user@example.com",
      name: "Tester",
    };
  });

  it("executes full RFC 9728 + RFC 8414 + DCR + PKCE + combined/single MCP + refresh + revoke while keeping legacy /api/mcp intact", async () => {
    // 1. Legacy endpoint /api/mcp stays strictly untouched (WWW-Authenticate: Bearer)
    const legacy401 = await handleMcpHttpRequest(
      new Request("http://localhost:3000/api/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" }),
      }),
      { authenticate: async () => null, listProjects: async () => [] },
    );
    expect(legacy401.status).toBe(401);
    expect(legacy401.headers.get("WWW-Authenticate")).toBe("Bearer");

    // 2. OAuth endpoint returns 401 with resource_metadata challenge + CORS OPTIONS works
    const preflight = await optionsAllMcp(
      new Request(`${ORIGIN}/api/oauth/all/mcp`, { method: "OPTIONS" }),
    );
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("Access-Control-Allow-Origin")).toBe("*");

    const oauth401 = await postAllMcp(
      new Request(`${ORIGIN}/api/oauth/all/mcp`, {
        method: "POST",
        headers: { ...PROXY_HEADERS, "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" }),
      }),
    );
    expect(oauth401.status).toBe(401);
    expect(oauth401.headers.get("WWW-Authenticate")).toBe(
      `Bearer resource_metadata="${ORIGIN}/.well-known/oauth-protected-resource/api/oauth/all/mcp"`,
    );

    // 3. Discovery metadata endpoints advertise correct endpoints behind proxy
    const prmRes = await getAllPrm(
      new Request(`${ORIGIN}/.well-known/oauth-protected-resource/api/oauth/all/mcp`, {
        headers: PROXY_HEADERS,
      }),
    );
    const prm = (await prmRes.json()) as {
      resource: string;
      authorization_servers: string[];
      scopes_supported: string[];
    };
    expect(prm.resource).toBe(`${ORIGIN}/api/oauth/all/mcp`);
    expect(prm.authorization_servers).toEqual([ORIGIN]);
    expect(prm.scopes_supported).toEqual(["vibekit", "designkit", "offline_access"]);

    const asMetaRes = await getAuthServerMeta(
      new Request(`${ORIGIN}/.well-known/oauth-authorization-server`, {
        headers: PROXY_HEADERS,
      }),
    );
    const oidcMetaRes = await getOpenIdMeta(
      new Request(`${ORIGIN}/.well-known/openid-configuration`, {
        headers: PROXY_HEADERS,
      }),
    );
    const asMeta = (await asMetaRes.json()) as Record<string, unknown>;
    const oidcMeta = (await oidcMetaRes.json()) as Record<string, unknown>;
    expect(asMeta.issuer).toBe(ORIGIN);
    expect(asMeta.client_id_metadata_document_supported).toBe(true);
    expect(asMeta.code_challenge_methods_supported).toEqual(["S256"]);
    expect(oidcMeta.token_endpoint).toBe(`${ORIGIN}/api/oauth/token`);

    // 4. DCR Client registration (Claude callback)
    const dcrRes = await postRegister(
      new Request(`${ORIGIN}/api/oauth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_name: "Claude",
          redirect_uris: ["https://claude.ai/api/mcp/auth_callback"],
          token_endpoint_auth_method: "none",
        }),
      }),
    );
    expect(dcrRes.status).toBe(201);
    const dcr = (await dcrRes.json()) as { client_id: string };
    expect(dcr.client_id.startsWith("vkcl_")).toBe(true);

    // 5. Authorize Consent Decision (PKCE S256)
    const codeVerifier = "verifier_claude_web_free_pkce_secret_value_0123456789";
    const codeChallenge = computePkceS256Challenge(codeVerifier);
    const consentToken = createOAuthConsentToken({
      userId: "user-oauth-1",
      clientId: dcr.client_id,
      redirectUri: "https://claude.ai/api/mcp/auth_callback",
      codeChallenge,
      scopes: ["vibekit", "designkit", "offline_access"],
      resource: `${ORIGIN}/api/oauth/all/mcp`,
      state: "xyz-state-1",
    });
    const decisionRes = await postDecision(
      new Request(`${ORIGIN}/api/oauth/authorize/decision`, {
        method: "POST",
        headers: {
          ...PROXY_HEADERS,
          "Content-Type": "application/json",
          Origin: ORIGIN,
        },
        body: JSON.stringify({
          decision: "approve",
          consent_token: consentToken,
          client_id: dcr.client_id,
          redirect_uri: "https://claude.ai/api/mcp/auth_callback",
          code_challenge: codeChallenge,
          code_challenge_method: "S256",
          state: "xyz-state-1",
          resource: `${ORIGIN}/api/oauth/all/mcp`,
          scopes: ["vibekit", "designkit", "offline_access"],
        }),
      }),
    );
    expect(decisionRes.status).toBe(200);
    const decisionJson = (await decisionRes.json()) as { redirectTo: string };
    const callbackUrl = new URL(decisionJson.redirectTo);
    expect(callbackUrl.origin).toBe("https://claude.ai");
    expect(callbackUrl.searchParams.get("state")).toBe("xyz-state-1");
    const authCode = callbackUrl.searchParams.get("code")!;
    expect(authCode.startsWith("vkc_")).toBe(true);

    // 6. Exchange code for OAuth Bearer + Refresh Token
    const tokenRes = await postToken(
      new Request(`${ORIGIN}/api/oauth/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          client_id: dcr.client_id,
          code: authCode,
          redirect_uri: "https://claude.ai/api/mcp/auth_callback",
          code_verifier: codeVerifier,
          resource: `${ORIGIN}/api/oauth/all/mcp`,
        }).toString(),
      }),
    );
    expect(tokenRes.status).toBe(200);
    const tokens = (await tokenRes.json()) as {
      access_token: string;
      refresh_token: string;
      token_type: string;
    };
    expect(tokens.access_token.startsWith("vko_")).toBe(true);
    expect(tokens.refresh_token.startsWith("vkr_")).toBe(true);
    expect(tokens.token_type).toBe("Bearer");

    // 7. Call /api/oauth/all/mcp (all 27 tools!) + ping call
    const listAllRes = await postAllMcp(
      new Request(`${ORIGIN}/api/oauth/all/mcp`, {
        method: "POST",
        headers: {
          ...PROXY_HEADERS,
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          Authorization: `Bearer ${tokens.access_token}`,
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }),
      }),
    );
    expect(listAllRes.status).toBe(200);
    const listJson = (await listAllRes.json()) as {
      result?: { tools?: Array<{ name: string }> };
    };
    const allToolNames = listJson.result?.tools?.map((t) => t.name) ?? [];
    expect(allToolNames).toHaveLength(29);
    expect(allToolNames).toContain("ping");
    expect(allToolNames).toContain("get_design_status");
    expect(allToolNames).toContain("add_design_pages");
    expect(allToolNames).toContain("save_design_page");

    const pingRes = await postAllMcp(
      new Request(`${ORIGIN}/api/oauth/all/mcp`, {
        method: "POST",
        headers: {
          ...PROXY_HEADERS,
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          Authorization: `Bearer ${tokens.access_token}`,
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 3,
          method: "tools/call",
          params: { name: "ping", arguments: {} },
        }),
      }),
    );
    expect(pingRes.status).toBe(200);

    // 8. Audience enforcement: token bound to /api/oauth/all/mcp cannot replay against /api/oauth/mcp or /api/oauth/designkit/mcp
    const crossVibeKit = await postVibeKitMcp(
      new Request(`${ORIGIN}/api/oauth/mcp`, {
        method: "POST",
        headers: {
          ...PROXY_HEADERS,
          "Content-Type": "application/json",
          Authorization: `Bearer ${tokens.access_token}`,
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 4, method: "tools/list" }),
      }),
    );
    expect(crossVibeKit.status).toBe(401);

    const crossDesignKit = await postDesignKitMcp(
      new Request(`${ORIGIN}/api/oauth/designkit/mcp`, {
        method: "POST",
        headers: {
          ...PROXY_HEADERS,
          "Content-Type": "application/json",
          Authorization: `Bearer ${tokens.access_token}`,
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 5, method: "tools/list" }),
      }),
    );
    expect(crossDesignKit.status).toBe(401);

    // 9. Refresh token rotation invalidates old token and returns fresh pair
    const refreshRes = await postToken(
      new Request(`${ORIGIN}/api/oauth/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          client_id: dcr.client_id,
          refresh_token: tokens.refresh_token,
        }).toString(),
      }),
    );
    expect(refreshRes.status).toBe(200);
    const rotated = (await refreshRes.json()) as {
      access_token: string;
      refresh_token: string;
    };
    expect(rotated.access_token).not.toBe(tokens.access_token);

    const oldTokenRetry = await postAllMcp(
      new Request(`${ORIGIN}/api/oauth/all/mcp`, {
        method: "POST",
        headers: {
          ...PROXY_HEADERS,
          "Content-Type": "application/json",
          Authorization: `Bearer ${tokens.access_token}`,
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 6, method: "tools/list" }),
      }),
    );
    expect(oldTokenRetry.status).toBe(401);

    // 10. Revoke rotated token -> 401 afterwards
    const revokeRes = await postRevoke(
      new Request(`${ORIGIN}/api/oauth/revoke`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: rotated.access_token,
          client_id: dcr.client_id,
        }),
      }),
    );
    expect(revokeRes.status).toBe(200);

    const afterRevoke = await postAllMcp(
      new Request(`${ORIGIN}/api/oauth/all/mcp`, {
        method: "POST",
        headers: {
          ...PROXY_HEADERS,
          "Content-Type": "application/json",
          Authorization: `Bearer ${rotated.access_token}`,
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 7, method: "tools/list" }),
      }),
    );
    expect(afterRevoke.status).toBe(401);
  });
});
