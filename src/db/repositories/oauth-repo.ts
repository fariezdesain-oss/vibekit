import { and, desc, eq, isNull, or, sql } from "drizzle-orm";
import {
  generateOAuthSecret,
  hashOAuthValue,
  isOAuthResourceAllowedForEndpoint,
  isValidCimdClientId,
  isValidOAuthRedirectUri,
  normalizeOAuthResourceUri,
  OAUTH_ACCESS_PREFIX,
  OAUTH_ACCESS_TTL_MS,
  OAUTH_CLIENT_PREFIX,
  OAUTH_CODE_PREFIX,
  OAUTH_CODE_TTL_MS,
  OAUTH_REFRESH_PREFIX,
  OAUTH_REFRESH_TTL_MS,
  verifyOAuthHash,
  verifyPkceS256,
} from "@/core/oauth";
import { getDb, withTransaction } from "@/db/client";
import type { AuthenticatedTokenContext } from "@/db/repositories/tokens-repo";
import { oauthAuthCodes, oauthClients, oauthTokens } from "@/db/schema";
import { cimdMetadataSchema, type OAuthScope } from "@/lib/schemas/oauth";
import type { TokenScope } from "@/lib/schemas/token";

const CIMD_CACHE_TTL_MS = 10 * 60 * 1000;
const CIMD_FETCH_TIMEOUT_MS = 3_000;
const CIMD_MAX_BYTES = 32_768;
const LAST_USED_THROTTLE_MS = 60_000;

export interface OAuthClientRecord {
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

export type OAuthScopedAuthResult =
  | { ok: true; context: AuthenticatedTokenContext }
  | {
      ok: false;
      status: 401 | 403;
      error: "invalid_token" | "insufficient_scope";
    };

export async function registerDcrClient(params: {
  clientName?: string;
  redirectUris: string[];
  grantTypes?: string[];
  tokenEndpointAuthMethod?: "none" | "client_secret_post" | "client_secret_basic";
}): Promise<
  | {
      ok: true;
      client: OAuthClientRecord;
      clientSecretPlaintext: string | null;
    }
  | { ok: false; message: string }
> {
  for (const uri of params.redirectUris) {
    if (!isValidOAuthRedirectUri(uri)) {
      return {
        ok: false,
        message: `redirect_uri tidak valid atau tidak diizinkan: ${uri}`,
      };
    }
  }

  const clientId = generateOAuthSecret(OAUTH_CLIENT_PREFIX, 18).plaintext;
  const authMethod = params.tokenEndpointAuthMethod ?? "none";
  const secretPair =
    authMethod === "none" ? null : generateOAuthSecret(OAUTH_CLIENT_PREFIX, 24);
  const clientName =
    params.clientName?.trim() ||
    inferFriendlyClientName(params.redirectUris[0]) ||
    "MCP Client";

  const grantTypes =
    params.grantTypes && params.grantTypes.length > 0
      ? params.grantTypes
      : ["authorization_code", "refresh_token"];

  const [created] = await getDb()
    .insert(oauthClients)
    .values({
      clientId,
      registrationType: "dcr",
      clientName,
      clientSecretHash: secretPair?.hash ?? null,
      redirectUris: params.redirectUris,
      grantTypes,
      tokenEndpointAuthMethod: authMethod,
    })
    .returning();

  return {
    ok: true,
    client: created!,
    clientSecretPlaintext: secretPair?.plaintext ?? null,
  };
}

function inferFriendlyClientName(uriOrId?: string): string | null {
  if (!uriOrId) return null;
  const lower = uriOrId.toLowerCase();
  if (lower.includes("claude.ai") || lower.includes("anthropic")) return "Claude";
  if (lower.includes("chatgpt.com") || lower.includes("openai.com")) return "ChatGPT";
  try {
    return new URL(uriOrId).hostname;
  } catch {
    return null;
  }
}

export async function resolveOAuthClient(
  clientId: string,
): Promise<OAuthClientRecord | null> {
  const trimmed = clientId.trim();
  if (!trimmed) return null;

  const [existing] = await getDb()
    .select()
    .from(oauthClients)
    .where(eq(oauthClients.clientId, trimmed))
    .limit(1);

  if (existing) {
    if (existing.registrationType === "dcr") {
      return existing;
    }
    if (
      existing.metadataFetchedAt &&
      Date.now() - existing.metadataFetchedAt.getTime() < CIMD_CACHE_TTL_MS
    ) {
      return existing;
    }
  }

  if (!isValidCimdClientId(trimmed)) {
    return existing ?? null;
  }

  try {
    const res = await fetch(trimmed, {
      method: "GET",
      headers: { Accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(CIMD_FETCH_TIMEOUT_MS),
    });
    if (!res.ok) {
      return existing ?? null;
    }

    const contentLength = Number(res.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > CIMD_MAX_BYTES) {
      return existing ?? null;
    }

    const rawText = await res.text();
    if (Buffer.byteLength(rawText, "utf8") > CIMD_MAX_BYTES) {
      return existing ?? null;
    }

    const parsedJson = JSON.parse(rawText) as unknown;
    const parsed = cimdMetadataSchema.safeParse(parsedJson);
    if (!parsed.success || parsed.data.client_id !== trimmed) {
      return existing ?? null;
    }

    for (const uri of parsed.data.redirect_uris) {
      if (!isValidOAuthRedirectUri(uri)) {
        return existing ?? null;
      }
    }

    const now = new Date();
    const clientName =
      parsed.data.client_name ?? inferFriendlyClientName(trimmed) ?? "MCP Client";
    const grantTypes = parsed.data.grant_types ?? [
      "authorization_code",
      "refresh_token",
    ];
    const tokenAuthMethod = parsed.data.token_endpoint_auth_method ?? "none";

    const [upserted] = await getDb()
      .insert(oauthClients)
      .values({
        clientId: trimmed,
        registrationType: "cimd",
        clientName,
        clientSecretHash: null,
        redirectUris: parsed.data.redirect_uris,
        grantTypes,
        tokenEndpointAuthMethod: tokenAuthMethod,
        metadataFetchedAt: now,
      })
      .onConflictDoUpdate({
        target: oauthClients.clientId,
        set: {
          clientName,
          redirectUris: parsed.data.redirect_uris,
          grantTypes,
          tokenEndpointAuthMethod: tokenAuthMethod,
          metadataFetchedAt: now,
        },
      })
      .returning();

    return upserted ?? existing ?? null;
  } catch {
    return existing ?? null;
  }
}

export async function createAuthorizationCode(params: {
  clientId: string;
  userId: string;
  redirectUri: string;
  scopes: OAuthScope[];
  resource?: string | null;
  codeChallenge: string;
  codeChallengeMethod: "S256";
}): Promise<{ code: string; expiresAt: Date }> {
  const { plaintext, hash } = generateOAuthSecret(OAUTH_CODE_PREFIX, 24);
  const expiresAt = new Date(Date.now() + OAUTH_CODE_TTL_MS);
  const normResource = normalizeOAuthResourceUri(params.resource);

  await getDb().insert(oauthAuthCodes).values({
    codeHash: hash,
    clientId: params.clientId,
    userId: params.userId,
    redirectUri: params.redirectUri,
    scopes: params.scopes,
    resource: normResource,
    codeChallenge: params.codeChallenge,
    codeChallengeMethod: params.codeChallengeMethod,
    expiresAt,
  });

  return { code: plaintext, expiresAt };
}

function validateClientSecretIfRequired(params: {
  client: OAuthClientRecord;
  providedClientSecret?: string | null;
}): boolean {
  if (!params.client.clientSecretHash) {
    return true;
  }
  if (!params.providedClientSecret) {
    return false;
  }
  return verifyOAuthHash(
    params.providedClientSecret,
    params.client.clientSecretHash,
  );
}

export async function exchangeAuthorizationCodeTx(params: {
  code: string;
  clientId: string;
  clientSecret?: string | null;
  redirectUri: string;
  codeVerifier: string;
  resource?: string | null;
}): Promise<
  | {
      ok: true;
      accessToken: string;
      refreshToken: string;
      expiresIn: number;
      scopes: OAuthScope[];
    }
  | { ok: false; error: "invalid_grant" | "invalid_client"; description: string }
> {
  if (!params.code.startsWith(OAUTH_CODE_PREFIX)) {
    return {
      ok: false,
      error: "invalid_grant",
      description: "Format authorization code tidak valid.",
    };
  }

  const client = await resolveOAuthClient(params.clientId);
  if (
    !client ||
    !validateClientSecretIfRequired({
      client,
      providedClientSecret: params.clientSecret,
    })
  ) {
    return {
      ok: false,
      error: "invalid_client",
      description: "Kredensial klien OAuth tidak valid.",
    };
  }

  const codeHash = hashOAuthValue(params.code);
  const now = new Date();

  return withTransaction(async (tx) => {
    const locked = await tx.execute<{
      id: string;
      client_id: string;
      user_id: string;
      redirect_uri: string;
      scopes: OAuthScope[];
      resource: string | null;
      code_challenge: string;
      code_challenge_method: string;
      expires_at: Date | string;
      consumed_at: Date | string | null;
    }>(sql`
      SELECT id, client_id, user_id, redirect_uri, scopes, resource,
             code_challenge, code_challenge_method, expires_at, consumed_at
      FROM oauth_auth_codes
      WHERE code_hash = ${codeHash}
      LIMIT 1
      FOR UPDATE
    `);

    const row = locked.rows[0];
    if (!row) {
      return {
        ok: false as const,
        error: "invalid_grant" as const,
        description: "Authorization code tidak ditemukan.",
      };
    }

    if (row.consumed_at !== null) {
      // Replay attempt: revoke active tokens issued to this client+user pair.
      await tx
        .update(oauthTokens)
        .set({ revokedAt: now })
        .where(
          and(
            eq(oauthTokens.clientId, row.client_id),
            eq(oauthTokens.userId, row.user_id),
            isNull(oauthTokens.revokedAt),
          ),
        );
      return {
        ok: false as const,
        error: "invalid_grant" as const,
        description: "Authorization code sudah pernah digunakan.",
      };
    }

    const expiresAt = new Date(row.expires_at);
    if (expiresAt.getTime() <= now.getTime()) {
      return {
        ok: false as const,
        error: "invalid_grant" as const,
        description: "Authorization code sudah kedaluwarsa.",
      };
    }

    if (row.client_id !== params.clientId || row.redirect_uri !== params.redirectUri) {
      return {
        ok: false as const,
        error: "invalid_grant" as const,
        description: "client_id atau redirect_uri tidak cocok dengan permintaan awal.",
      };
    }

    if (row.resource && params.resource) {
      const normReq = normalizeOAuthResourceUri(params.resource);
      if (!normReq || normReq !== row.resource) {
        return {
          ok: false as const,
          error: "invalid_grant" as const,
          description: "Parameter resource tidak sesuai dengan authorization code.",
        };
      }
    }

    if (
      row.code_challenge_method !== "S256" ||
      !verifyPkceS256(params.codeVerifier, row.code_challenge)
    ) {
      return {
        ok: false as const,
        error: "invalid_grant" as const,
        description: "Verifikasi PKCE code_verifier gagal.",
      };
    }

    await tx
      .update(oauthAuthCodes)
      .set({ consumedAt: now })
      .where(eq(oauthAuthCodes.id, row.id));

    const accessPair = generateOAuthSecret(OAUTH_ACCESS_PREFIX, 32);
    const refreshPair = generateOAuthSecret(OAUTH_REFRESH_PREFIX, 32);
    const effectiveResource =
      row.resource ?? normalizeOAuthResourceUri(params.resource);

    await tx.insert(oauthTokens).values({
      clientId: client.clientId,
      clientName: client.clientName,
      userId: row.user_id,
      accessTokenHash: accessPair.hash,
      refreshTokenHash: refreshPair.hash,
      scopes: row.scopes,
      resource: effectiveResource,
      accessExpiresAt: new Date(now.getTime() + OAUTH_ACCESS_TTL_MS),
      refreshExpiresAt: new Date(now.getTime() + OAUTH_REFRESH_TTL_MS),
    });

    return {
      ok: true as const,
      accessToken: accessPair.plaintext,
      refreshToken: refreshPair.plaintext,
      expiresIn: Math.floor(OAUTH_ACCESS_TTL_MS / 1000),
      scopes: row.scopes,
    };
  });
}

export async function refreshOAuthTokenTx(params: {
  refreshToken: string;
  clientId?: string | null;
  clientSecret?: string | null;
  resource?: string | null;
}): Promise<
  | {
      ok: true;
      accessToken: string;
      refreshToken: string;
      expiresIn: number;
      scopes: OAuthScope[];
    }
  | { ok: false; error: "invalid_grant" | "invalid_client"; description: string }
> {
  if (!params.refreshToken.startsWith(OAUTH_REFRESH_PREFIX)) {
    return {
      ok: false,
      error: "invalid_grant",
      description: "Format refresh_token tidak valid.",
    };
  }

  const refreshHash = hashOAuthValue(params.refreshToken);
  const now = new Date();

  const result = await withTransaction(async (tx) => {
    const locked = await tx.execute<{
      id: string;
      client_id: string;
      client_name: string;
      user_id: string;
      scopes: OAuthScope[];
      resource: string | null;
      refresh_expires_at: Date | string | null;
      revoked_at: Date | string | null;
    }>(sql`
      SELECT id, client_id, client_name, user_id, scopes, resource,
             refresh_expires_at, revoked_at
      FROM oauth_tokens
      WHERE refresh_token_hash = ${refreshHash}
      LIMIT 1
      FOR UPDATE
    `);

    const row = locked.rows[0];
    if (!row || row.revoked_at !== null) {
      return {
        ok: false as const,
        error: "invalid_grant" as const,
        description: "Refresh token tidak valid atau sudah dicabut.",
      };
    }

    if (params.clientId && row.client_id !== params.clientId) {
      return {
        ok: false as const,
        error: "invalid_client" as const,
        description: "client_id tidak cocok dengan refresh_token.",
      };
    }

    if (row.refresh_expires_at && new Date(row.refresh_expires_at) <= now) {
      return {
        ok: false as const,
        error: "invalid_grant" as const,
        description: "Refresh token sudah kedaluwarsa. Silakan hubungkan ulang.",
      };
    }

    const client = await resolveOAuthClient(row.client_id);
    if (
      client &&
      !validateClientSecretIfRequired({
        client,
        providedClientSecret: params.clientSecret,
      })
    ) {
      return {
        ok: false as const,
        error: "invalid_client" as const,
        description: "client_secret tidak valid.",
      };
    }

    if (
      params.resource &&
      row.resource &&
      !isOAuthResourceAllowedForEndpoint({
        tokenResource: params.resource,
        expectedResourceUrl: row.resource,
      })
    ) {
      return {
        ok: false as const,
        error: "invalid_grant" as const,
        description: "Parameter resource tidak sesuai dengan refresh_token.",
      };
    }

    await tx
      .update(oauthTokens)
      .set({ revokedAt: now })
      .where(eq(oauthTokens.id, row.id));

    const accessPair = generateOAuthSecret(OAUTH_ACCESS_PREFIX, 32);
    const refreshPair = generateOAuthSecret(OAUTH_REFRESH_PREFIX, 32);

    await tx.insert(oauthTokens).values({
      clientId: row.client_id,
      clientName: row.client_name,
      userId: row.user_id,
      accessTokenHash: accessPair.hash,
      refreshTokenHash: refreshPair.hash,
      scopes: row.scopes,
      resource: row.resource,
      accessExpiresAt: new Date(now.getTime() + OAUTH_ACCESS_TTL_MS),
      refreshExpiresAt: new Date(now.getTime() + OAUTH_REFRESH_TTL_MS),
    });

    return {
      ok: true as const,
      accessToken: accessPair.plaintext,
      refreshToken: refreshPair.plaintext,
      expiresIn: Math.floor(OAUTH_ACCESS_TTL_MS / 1000),
      scopes: row.scopes,
    };
  });

  return result;
}

export async function authenticateOAuthAccessTokenForScope(params: {
  authorizationHeader: string | null | undefined;
  requiredScopes: readonly TokenScope[];
  expectedResourceUrl: string;
}): Promise<OAuthScopedAuthResult> {
  const match = /^Bearer\s+(vko_[A-Za-z0-9_-]+)$/i.exec(
    params.authorizationHeader?.trim() ?? "",
  );
  const plaintext = match?.[1] ?? null;
  if (!plaintext) {
    return { ok: false, status: 401, error: "invalid_token" };
  }

  const candidateHash = hashOAuthValue(plaintext);
  const [record] = await getDb()
    .select()
    .from(oauthTokens)
    .where(eq(oauthTokens.accessTokenHash, candidateHash))
    .limit(1);

  const now = new Date();
  if (
    !record ||
    record.revokedAt !== null ||
    record.accessExpiresAt <= now ||
    !verifyOAuthHash(plaintext, record.accessTokenHash)
  ) {
    return { ok: false, status: 401, error: "invalid_token" };
  }

  if (
    !isOAuthResourceAllowedForEndpoint({
      tokenResource: record.resource,
      expectedResourceUrl: params.expectedResourceUrl,
    })
  ) {
    return { ok: false, status: 401, error: "invalid_token" };
  }

  const tokenAppScopes = record.scopes.filter(
    (s): s is TokenScope => s === "vibekit" || s === "designkit",
  );
  const hasAllRequired = params.requiredScopes.every((req) =>
    tokenAppScopes.includes(req),
  );
  if (!hasAllRequired) {
    return { ok: false, status: 403, error: "insufficient_scope" };
  }

  if (
    !record.lastUsedAt ||
    now.getTime() - record.lastUsedAt.getTime() >= LAST_USED_THROTTLE_MS
  ) {
    await getDb()
      .update(oauthTokens)
      .set({ lastUsedAt: now })
      .where(eq(oauthTokens.id, record.id));
  }

  return {
    ok: true,
    context: {
      tokenId: record.id,
      userId: record.userId,
      scopedProjectId: null,
      scopes: tokenAppScopes,
    },
  };
}

export async function revokeOAuthTokenByValue(plaintext: string): Promise<void> {
  const hash = hashOAuthValue(plaintext.trim());
  const now = new Date();
  await getDb()
    .update(oauthTokens)
    .set({ revokedAt: now })
    .where(
      and(
        isNull(oauthTokens.revokedAt),
        or(
          eq(oauthTokens.accessTokenHash, hash),
          eq(oauthTokens.refreshTokenHash, hash),
        ),
      ),
    );
}

export async function listUserOAuthConnections(userId: string) {
  return getDb()
    .select({
      id: oauthTokens.id,
      clientId: oauthTokens.clientId,
      clientName: oauthTokens.clientName,
      scopes: oauthTokens.scopes,
      resource: oauthTokens.resource,
      lastUsedAt: oauthTokens.lastUsedAt,
      createdAt: oauthTokens.createdAt,
      accessExpiresAt: oauthTokens.accessExpiresAt,
    })
    .from(oauthTokens)
    .where(and(eq(oauthTokens.userId, userId), isNull(oauthTokens.revokedAt)))
    .orderBy(desc(oauthTokens.createdAt));
}

export async function revokeUserOAuthConnection(
  userId: string,
  connectionId: string,
) {
  const [updated] = await getDb()
    .update(oauthTokens)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(oauthTokens.id, connectionId),
        eq(oauthTokens.userId, userId),
        isNull(oauthTokens.revokedAt),
      ),
    )
    .returning({ id: oauthTokens.id });

  return updated ?? null;
}
