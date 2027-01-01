import { randomUUID } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import {
  generateOAuthSecret,
  hashOAuthValue,
  isOAuthResourceAllowedForEndpoint,
  isValidCimdClientId,
  isValidVibeKitResourceForOrigin,
  normalizeOAuthResourceUri,
  OAUTH_ACCESS_PREFIX,
  OAUTH_ACCESS_TTL_MS,
  OAUTH_CODE_PREFIX,
  OAUTH_CODE_TTL_MS,
  OAUTH_REFRESH_PREFIX,
  OAUTH_REFRESH_TTL_MS,
  verifyOAuthHash,
  verifyPkceS256,
} from "@/core/oauth";
import { getDb, withTransaction } from "@/db/client";
import { resolveOAuthClient } from "@/db/repositories/oauth/clients";
import {
  LAST_USED_THROTTLE_MS,
  validateClientSecretIfRequired,
  type ClientAuthMethodUsed,
  type OAuthScopedAuthResult,
} from "@/db/repositories/oauth/types";
import { oauthAuthCodes, oauthClients, oauthTokens } from "@/db/schema";
import type { OAuthScope } from "@/lib/schemas/oauth";
import type { TokenScope } from "@/lib/schemas/token";

const REFRESH_ROTATION_GRACE_MS = 15_000;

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

export async function exchangeAuthorizationCodeTx(params: {
  code: string;
  clientId: string;
  clientSecret?: string | null;
  authMethodUsed?: ClientAuthMethodUsed;
  redirectUri: string;
  codeVerifier: string;
  resource?: string | null;
  expectedOrigin?: string;
}): Promise<
  | {
      ok: true;
      accessToken: string;
      refreshToken: string | null;
      expiresIn: number;
      scopes: OAuthScope[];
    }
  | {
      ok: false;
      error: "invalid_grant" | "invalid_client" | "invalid_target";
      description: string;
    }
> {
  if (!params.code.startsWith(OAUTH_CODE_PREFIX)) {
    return {
      ok: false,
      error: "invalid_grant",
      description: "Format authorization code tidak valid.",
    };
  }

  const isCimdClient = isValidCimdClientId(params.clientId);
  let client = isCimdClient ? null : await resolveOAuthClient(params.clientId);

  if (!isCimdClient) {
    if (
      !client ||
      !client.grantTypes.includes("authorization_code") ||
      !validateClientSecretIfRequired({
        client,
        providedClientSecret: params.clientSecret,
        authMethodUsed: params.authMethodUsed,
      })
    ) {
      return {
        ok: false,
        error: "invalid_client",
        description: "Kredensial klien OAuth tidak valid.",
      };
    }
  }

  const codeHash = hashOAuthValue(params.code);
  const preCodeLookup = await getDb().execute<{ client_id: string }>(sql`
    SELECT client_id
    FROM oauth_auth_codes
    WHERE code_hash = ${codeHash}
    LIMIT 1
  `);
  if (!preCodeLookup.rows[0] || preCodeLookup.rows[0].client_id !== params.clientId) {
    return {
      ok: false,
      error: "invalid_grant",
      description: "Authorization code tidak valid.",
    };
  }

  if (isCimdClient) {
    client = await resolveOAuthClient(params.clientId);
    if (
      !client ||
      !client.grantTypes.includes("authorization_code") ||
      !validateClientSecretIfRequired({
        client,
        providedClientSecret: params.clientSecret,
        authMethodUsed: params.authMethodUsed,
      })
    ) {
      return {
        ok: false,
        error: "invalid_client",
        description: "Kredensial klien OAuth tidak valid.",
      };
    }
  }

  if (!client) {
    return {
      ok: false,
      error: "invalid_client",
      description: "Kredensial klien OAuth tidak valid.",
    };
  }
  const resolvedClient = client;

  const now = new Date();

  return withTransaction(async (tx) => {
    const locked = await tx.execute<{
      id: string;
      family_id?: string | null;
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
      SELECT id, family_id, client_id, user_id, redirect_uri, scopes, resource,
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
        description: "Authorization code tidak valid.",
      };
    }

    if (row.consumed_at !== null) {
      // Only revoke the token family minted by this specific code when replayed by its owning client.
      if (row.client_id === params.clientId && row.family_id) {
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtextextended(${`oauth_family:${row.family_id}`}, 0))`,
        );
        await tx
          .update(oauthTokens)
          .set({ revokedAt: now })
          .where(
            and(
              eq(oauthTokens.familyId, row.family_id),
              isNull(oauthTokens.revokedAt),
            ),
          );
      }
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

    const consumeAndFail = async (
      error: "invalid_grant" | "invalid_target" = "invalid_grant",
      description = "Authorization code tidak valid.",
    ) => {
      await tx
        .update(oauthAuthCodes)
        .set({ consumedAt: now })
        .where(eq(oauthAuthCodes.id, row.id));
      return {
        ok: false as const,
        error,
        description,
      };
    };

    if (row.client_id !== params.clientId || row.redirect_uri !== params.redirectUri) {
      return consumeAndFail();
    }

    let normalizedReqResource: string | null = null;
    if (params.resource !== undefined && params.resource !== null && params.resource.trim() !== "") {
      normalizedReqResource = normalizeOAuthResourceUri(params.resource);
      if (!normalizedReqResource) {
        return consumeAndFail("invalid_target", "Parameter resource tidak valid.");
      }
      if (
        params.expectedOrigin &&
        !isValidVibeKitResourceForOrigin(
          normalizedReqResource,
          params.expectedOrigin,
        )
      ) {
        return consumeAndFail(
          "invalid_target",
          "Parameter resource tidak diizinkan.",
        );
      }
      if (row.resource) {
        if (
          !isOAuthResourceAllowedForEndpoint({
            tokenResource: row.resource,
            expectedResourceUrl: normalizedReqResource,
          })
        ) {
          return consumeAndFail(
            "invalid_target",
            "Parameter resource tidak sesuai dengan authorization code.",
          );
        }
      }
    }

    if (
      row.code_challenge_method !== "S256" ||
      !verifyPkceS256(params.codeVerifier, row.code_challenge)
    ) {
      return consumeAndFail();
    }

    const accessPair = generateOAuthSecret(OAUTH_ACCESS_PREFIX, 32);
    const shouldIssueRefresh =
      row.scopes.includes("offline_access") &&
      resolvedClient.grantTypes.includes("refresh_token");
    const refreshPair = shouldIssueRefresh
      ? generateOAuthSecret(OAUTH_REFRESH_PREFIX, 32)
      : null;
    const effectiveResource = normalizedReqResource ?? row.resource;
    const familyId = randomUUID();

    await tx
      .update(oauthAuthCodes)
      .set({ consumedAt: now, familyId })
      .where(eq(oauthAuthCodes.id, row.id));

    await tx.insert(oauthTokens).values({
      familyId,
      clientId: resolvedClient.clientId,
      clientName: resolvedClient.clientName,
      userId: row.user_id,
      accessTokenHash: accessPair.hash,
      refreshTokenHash: refreshPair?.hash ?? null,
      scopes: row.scopes,
      resource: effectiveResource,
      accessExpiresAt: new Date(now.getTime() + OAUTH_ACCESS_TTL_MS),
      refreshExpiresAt: refreshPair
        ? new Date(now.getTime() + OAUTH_REFRESH_TTL_MS)
        : null,
    });

    return {
      ok: true as const,
      accessToken: accessPair.plaintext,
      refreshToken: refreshPair?.plaintext ?? null,
      expiresIn: Math.floor(OAUTH_ACCESS_TTL_MS / 1000),
      scopes: row.scopes,
    };
  });
}

export async function refreshOAuthTokenTx(params: {
  refreshToken: string;
  clientId?: string | null;
  clientSecret?: string | null;
  authMethodUsed?: ClientAuthMethodUsed;
  resource?: string | null;
  scope?: string | null;
  expectedOrigin?: string;
  clientResolveOptions?: Parameters<typeof resolveOAuthClient>[1];
}): Promise<
  | {
      ok: true;
      accessToken: string;
      refreshToken: string | null;
      expiresIn: number;
      scopes: OAuthScope[];
    }
  | {
      ok: false;
      error: "invalid_grant" | "invalid_client" | "invalid_target" | "invalid_scope";
      description: string;
    }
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

  const preLookup = await getDb().execute<{
    client_id: string;
    family_id?: string | null;
  }>(sql`
    SELECT client_id, family_id
    FROM oauth_tokens
    WHERE refresh_token_hash = ${refreshHash}
    LIMIT 1
  `);
  const preClientId = preLookup.rows[0]?.client_id;
  const preFamilyId = preLookup.rows[0]?.family_id ?? null;
  const preResolvedClient = preClientId
    ? await resolveOAuthClient(preClientId, params.clientResolveOptions)
    : null;

  const result = await withTransaction(async (tx) => {
    if (preFamilyId && typeof tx.execute === "function") {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtextextended(${`oauth_family:${preFamilyId}`}, 0))`,
      );
    }
    const locked = await tx.execute<{
      id: string;
      family_id?: string | null;
      client_id: string;
      client_name: string;
      user_id: string;
      scopes: OAuthScope[];
      resource: string | null;
      refresh_expires_at: Date | string | null;
      revoked_at: Date | string | null;
    }>(sql`
      SELECT id, family_id, client_id, client_name, user_id, scopes, resource,
             refresh_expires_at, revoked_at
      FROM oauth_tokens
      WHERE refresh_token_hash = ${refreshHash}
      LIMIT 1
      FOR UPDATE
    `);

    const row = locked.rows[0];
    if (!row) {
      return {
        ok: false as const,
        error: "invalid_grant" as const,
        description: "Refresh token tidak valid atau sudah dicabut.",
      };
    }

    if (!params.clientId || row.client_id !== params.clientId) {
      return {
        ok: false as const,
        error: "invalid_client" as const,
        description: "client_id tidak cocok dengan refresh_token.",
      };
    }

    let client =
      preClientId && preClientId === row.client_id ? preResolvedClient : null;
    if (!client && (!preClientId || preClientId !== row.client_id)) {
      const [fallbackRow] = await tx
        .select()
        .from(oauthClients)
        .where(eq(oauthClients.clientId, row.client_id))
        .limit(1);
      if (fallbackRow && fallbackRow.registrationType === "dcr") {
        client = fallbackRow;
      }
    }
    if (
      !client ||
      !client.grantTypes.includes("refresh_token") ||
      !validateClientSecretIfRequired({
        client,
        providedClientSecret: params.clientSecret,
        authMethodUsed: params.authMethodUsed,
      })
    ) {
      return {
        ok: false as const,
        error: "invalid_client" as const,
        description: "Kredensial klien OAuth tidak valid.",
      };
    }

    if (row.revoked_at !== null) {
      const revokedAtMs = new Date(row.revoked_at).getTime();
      const withinGraceWindow =
        Number.isFinite(revokedAtMs) &&
        now.getTime() - revokedAtMs <= REFRESH_ROTATION_GRACE_MS;
      if (withinGraceWindow) {
        return {
          ok: false as const,
          error: "invalid_grant" as const,
          description:
            "Refresh token baru saja dirotasi. Gunakan token terbaru.",
        };
      }
      if (row.family_id) {
        await tx
          .update(oauthTokens)
          .set({ revokedAt: now })
          .where(
            and(
              eq(oauthTokens.familyId, row.family_id),
              isNull(oauthTokens.revokedAt),
            ),
          );
      }
      return {
        ok: false as const,
        error: "invalid_grant" as const,
        description: "Refresh token tidak valid atau sudah dicabut.",
      };
    }

    if (!row.scopes.includes("offline_access")) {
      return {
        ok: false as const,
        error: "invalid_grant" as const,
        description: "Token ini tidak memiliki izin offline_access untuk refresh.",
      };
    }

    if (!row.refresh_expires_at || new Date(row.refresh_expires_at) <= now) {
      return {
        ok: false as const,
        error: "invalid_grant" as const,
        description: "Refresh token sudah kedaluwarsa. Silakan hubungkan ulang.",
      };
    }

    let nextScopes: OAuthScope[] = row.scopes;
    if (params.scope !== undefined && params.scope !== null && params.scope.trim() !== "") {
      const requested = params.scope
        .trim()
        .split(/\s+/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      const uniqueRequested = [...new Set(requested)];
      const invalidOrWidened = uniqueRequested.some(
        (s) => !row.scopes.includes(s as OAuthScope),
      );
      const hasAppScope =
        uniqueRequested.includes("vibekit") ||
        uniqueRequested.includes("designkit");
      if (invalidOrWidened || !hasAppScope) {
        return {
          ok: false as const,
          error: "invalid_scope" as const,
          description:
            "Parameter scope tidak valid atau melebihi izin awal token.",
        };
      }
      nextScopes = uniqueRequested as OAuthScope[];
    }

    let nextResource = row.resource;
    if (params.resource !== undefined && params.resource !== null && params.resource.trim() !== "") {
      const normalizedReqResource = normalizeOAuthResourceUri(params.resource);
      if (!normalizedReqResource) {
        return {
          ok: false as const,
          error: "invalid_target" as const,
          description: "Parameter resource tidak valid.",
        };
      }
      if (
        params.expectedOrigin &&
        !isValidVibeKitResourceForOrigin(normalizedReqResource, params.expectedOrigin)
      ) {
        return {
          ok: false as const,
          error: "invalid_target" as const,
          description: "Parameter resource tidak diizinkan.",
        };
      }
      if (row.resource) {
        if (
          !isOAuthResourceAllowedForEndpoint({
            tokenResource: row.resource,
            expectedResourceUrl: normalizedReqResource,
          })
        ) {
          return {
            ok: false as const,
            error: "invalid_target" as const,
            description: "Parameter resource tidak sesuai dengan refresh_token.",
          };
        }
      }
      nextResource = normalizedReqResource;
    }

    await tx
      .update(oauthTokens)
      .set({ revokedAt: now })
      .where(eq(oauthTokens.id, row.id));

    const accessPair = generateOAuthSecret(OAUTH_ACCESS_PREFIX, 32);
    const shouldIssueRefresh = nextScopes.includes("offline_access");
    const refreshPair = shouldIssueRefresh
      ? generateOAuthSecret(OAUTH_REFRESH_PREFIX, 32)
      : null;
    const familyId = row.family_id ?? randomUUID();

    await tx.insert(oauthTokens).values({
      familyId,
      clientId: row.client_id,
      clientName: row.client_name,
      userId: row.user_id,
      accessTokenHash: accessPair.hash,
      refreshTokenHash: refreshPair?.hash ?? null,
      scopes: nextScopes,
      resource: nextResource,
      accessExpiresAt: new Date(now.getTime() + OAUTH_ACCESS_TTL_MS),
      refreshExpiresAt: refreshPair
        ? new Date(now.getTime() + OAUTH_REFRESH_TTL_MS)
        : null,
    });

    return {
      ok: true as const,
      accessToken: accessPair.plaintext,
      refreshToken: refreshPair?.plaintext ?? null,
      expiresIn: Math.floor(OAUTH_ACCESS_TTL_MS / 1000),
      scopes: nextScopes,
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
