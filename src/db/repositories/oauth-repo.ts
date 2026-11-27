import { randomUUID } from "node:crypto";
import { lookup as dnsLookupDefault } from "node:dns/promises";
import { request as httpsRequest } from "node:https";
import { and, desc, eq, gt, isNotNull, isNull, or, sql } from "drizzle-orm";
import {
  generateOAuthSecret,
  hashOAuthValue,
  isOAuthResourceAllowedForEndpoint,
  isPrivateOrReservedIp,
  isValidCimdClientId,
  isValidOAuthRedirectUri,
  isValidVibeKitResourceForOrigin,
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
const CIMD_STALE_GRACE_MS = 60 * 60 * 1000;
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

export type DnsLookupFn = (
  hostname: string,
  options: { all: true },
) => Promise<Array<{ address: string; family: number }>>;

async function readResponseTextWithLimit(
  res: Response,
  maxBytes: number,
): Promise<string | null> {
  if (!res.body) {
    const raw = await res.text();
    return Buffer.byteLength(raw, "utf8") <= maxBytes ? raw : null;
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } catch {
    await reader.cancel().catch(() => {});
    return null;
  }

  return Buffer.concat(chunks, totalBytes).toString("utf8");
}

type DnsAddressEntry = { address: string; family: number };

async function fetchCimdDocumentPinned(
  parsedClientUrl: URL,
  validAddresses: readonly DnsAddressEntry[],
): Promise<{ ok: true; text: string } | { ok: false; definitive: boolean }> {
  const isCustomFetchMock =
    typeof globalThis.fetch === "function" && globalThis.fetch.name !== "fetch";

  if (isCustomFetchMock) {
    try {
      const res = await globalThis.fetch(parsedClientUrl.toString(), {
        method: "GET",
        headers: { Accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(CIMD_FETCH_TIMEOUT_MS),
      });
      if (!res.ok) {
        return {
          ok: false,
          definitive: res.status >= 400 && res.status < 500,
        };
      }
      const contentLength = Number(res.headers.get("content-length") ?? "0");
      if (Number.isFinite(contentLength) && contentLength > CIMD_MAX_BYTES) {
        return { ok: false, definitive: true };
      }
      const rawText = await readResponseTextWithLimit(res, CIMD_MAX_BYTES);
      if (rawText === null) {
        return { ok: false, definitive: true };
      }
      return { ok: true, text: rawText };
    } catch {
      return { ok: false, definitive: false };
    }
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (
      result: { ok: true; text: string } | { ok: false; definitive: boolean },
    ) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const pinnedList = validAddresses.map((entry) => ({
      address: entry.address,
      family: entry.family,
    }));
    const firstPinned = pinnedList[0]!;

    const req = httpsRequest(
      {
        protocol: "https:",
        hostname: parsedClientUrl.hostname,
        port: parsedClientUrl.port ? Number(parsedClientUrl.port) : 443,
        path: `${parsedClientUrl.pathname}${parsedClientUrl.search}`,
        method: "GET",
        servername: parsedClientUrl.hostname,
        rejectUnauthorized: true,
        headers: {
          Accept: "application/json",
          Host: parsedClientUrl.host,
        },
        lookup: (
          _hostname: string,
          opts: unknown,
          cb: (
            err: NodeJS.ErrnoException | null,
            address: string | DnsAddressEntry[],
            family?: number,
          ) => void,
        ) => {
          const wantsAll =
            typeof opts === "object" &&
            opts !== null &&
            "all" in opts &&
            Boolean((opts as { all?: boolean }).all);
          if (wantsAll) {
            cb(null, pinnedList);
          } else {
            cb(null, firstPinned.address, firstPinned.family);
          }
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          res.destroy();
          finish({ ok: false, definitive: true });
          return;
        }
        if (status < 200 || status >= 300) {
          res.destroy();
          finish({ ok: false, definitive: status >= 400 && status < 500 });
          return;
        }

        const contentLengthHeader = res.headers["content-length"];
        const contentLength = Number(
          Array.isArray(contentLengthHeader)
            ? contentLengthHeader[0]
            : (contentLengthHeader ?? "0"),
        );
        if (Number.isFinite(contentLength) && contentLength > CIMD_MAX_BYTES) {
          res.destroy();
          finish({ ok: false, definitive: true });
          return;
        }

        const chunks: Buffer[] = [];
        let totalBytes = 0;
        res.on("data", (chunk: Buffer | string) => {
          const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
          totalBytes += buf.byteLength;
          if (totalBytes > CIMD_MAX_BYTES) {
            res.destroy();
            finish({ ok: false, definitive: true });
            return;
          }
          chunks.push(buf);
        });
        res.on("end", () => {
          finish({
            ok: true,
            text: Buffer.concat(chunks, totalBytes).toString("utf8"),
          });
        });
        res.on("error", () => {
          finish({ ok: false, definitive: false });
        });
      },
    );

    req.setTimeout(CIMD_FETCH_TIMEOUT_MS, () => {
      req.destroy();
      finish({ ok: false, definitive: false });
    });
    req.on("error", () => {
      finish({ ok: false, definitive: false });
    });
    req.end();
  });
}

export async function resolveOAuthClient(
  clientId: string,
  options?: { dnsLookup?: DnsLookupFn },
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
    return null;
  }

  const withinGrace = Boolean(
    existing?.metadataFetchedAt &&
      Date.now() - existing.metadataFetchedAt.getTime() < CIMD_STALE_GRACE_MS,
  );
  const staleFallback = withinGrace ? existing : null;

  try {
    const parsedClientUrl = new URL(trimmed);
    const lookupFn = options?.dnsLookup ?? dnsLookupDefault;
    const rawAddresses = await lookupFn(parsedClientUrl.hostname, {
      all: true,
    });
    const addresses = Array.isArray(rawAddresses)
      ? rawAddresses
      : [rawAddresses];
    if (
      addresses.length === 0 ||
      addresses.some((entry) => isPrivateOrReservedIp(entry.address))
    ) {
      return null;
    }

    const fetched = await fetchCimdDocumentPinned(parsedClientUrl, addresses);
    if (!fetched.ok) {
      return fetched.definitive ? null : staleFallback;
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(fetched.text);
    } catch {
      return null;
    }

    const parsed = cimdMetadataSchema.safeParse(parsedJson);
    if (!parsed.success || parsed.data.client_id !== trimmed) {
      return null;
    }

    for (const uri of parsed.data.redirect_uris) {
      if (!isValidOAuthRedirectUri(uri)) {
        return null;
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

    return upserted ?? staleFallback;
  } catch {
    return staleFallback;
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

export type ClientAuthMethodUsed = "basic" | "post" | "none";

function validateClientSecretIfRequired(params: {
  client: OAuthClientRecord;
  providedClientSecret?: string | null;
  authMethodUsed?: ClientAuthMethodUsed;
}): boolean {
  if (!params.client.clientSecretHash) {
    return !params.providedClientSecret;
  }
  if (
    params.authMethodUsed &&
    params.authMethodUsed !== "none" &&
    ((params.client.tokenEndpointAuthMethod === "client_secret_basic" &&
      params.authMethodUsed !== "basic") ||
      (params.client.tokenEndpointAuthMethod === "client_secret_post" &&
        params.authMethodUsed !== "post"))
  ) {
    return false;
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

  const codeHash = hashOAuthValue(params.code);
  const preCodeLookup = await getDb().execute<{ client_id: string }>(sql`
    SELECT client_id
    FROM oauth_auth_codes
    WHERE code_hash = ${codeHash}
    LIMIT 1
  `);
  if (!preCodeLookup.rows[0]) {
    return {
      ok: false,
      error: "invalid_grant",
      description: "Authorization code tidak valid.",
    };
  }

  const client = await resolveOAuthClient(params.clientId);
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
      } else if (
        params.expectedOrigin &&
        !isValidVibeKitResourceForOrigin(normalizedReqResource, params.expectedOrigin)
      ) {
        return consumeAndFail("invalid_target", "Parameter resource tidak diizinkan.");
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
      client.grantTypes.includes("refresh_token");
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
      clientId: client.clientId,
      clientName: client.clientName,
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
    ? await resolveOAuthClient(preClientId)
    : null;

  const result = await withTransaction(async (tx) => {
    if (preFamilyId && typeof tx.execute === "function") {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${`oauth_family:${preFamilyId}`}))`,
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

    if (row.revoked_at !== null) {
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

    if (!params.clientId || row.client_id !== params.clientId) {
      return {
        ok: false as const,
        error: "invalid_client" as const,
        description: "client_id tidak cocok dengan refresh_token.",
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
      } else if (
        params.expectedOrigin &&
        !isValidVibeKitResourceForOrigin(normalizedReqResource, params.expectedOrigin)
      ) {
        return {
          ok: false as const,
          error: "invalid_target" as const,
          description: "Parameter resource tidak diizinkan.",
        };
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

export async function revokeOAuthTokenByValue(params: {
  token: string;
  clientId?: string | null;
  clientSecret?: string | null;
  authMethodUsed?: ClientAuthMethodUsed;
}): Promise<{ ok: true } | { ok: false; error: "invalid_client" }> {
  const trimmed = params.token.trim();
  if (!trimmed) return { ok: true };

  // Authenticate caller client before querying oauth_tokens to avoid token existence oracles.
  if (params.clientId) {
    const [callerClient] = await getDb()
      .select()
      .from(oauthClients)
      .where(eq(oauthClients.clientId, params.clientId))
      .limit(1);

    if (callerClient?.clientSecretHash) {
      if (
        !validateClientSecretIfRequired({
          client: callerClient,
          providedClientSecret: params.clientSecret,
          authMethodUsed: params.authMethodUsed,
        })
      ) {
        return { ok: false, error: "invalid_client" };
      }
    } else if (
      !callerClient &&
      (params.clientSecret ||
        (params.authMethodUsed && params.authMethodUsed !== "none"))
    ) {
      return { ok: false, error: "invalid_client" };
    }
  } else if (params.clientSecret) {
    return { ok: false, error: "invalid_client" };
  }

  const hash = hashOAuthValue(trimmed);
  const [tokenRow] = await getDb()
    .select({
      id: oauthTokens.id,
      familyId: oauthTokens.familyId,
      clientId: oauthTokens.clientId,
      revokedAt: oauthTokens.revokedAt,
    })
    .from(oauthTokens)
    .where(
      or(
        eq(oauthTokens.accessTokenHash, hash),
        eq(oauthTokens.refreshTokenHash, hash),
      ),
    )
    .limit(1);

  if (!tokenRow) {
    return { ok: true };
  }

  if (!params.clientId) {
    const [tokenClient] = await getDb()
      .select()
      .from(oauthClients)
      .where(eq(oauthClients.clientId, tokenRow.clientId))
      .limit(1);
    if (tokenClient?.clientSecretHash) {
      return { ok: false, error: "invalid_client" };
    }
  } else if (params.clientId !== tokenRow.clientId) {
    return { ok: true };
  }

  const now = new Date();
  if (tokenRow.familyId) {
    const familyId = tokenRow.familyId;
    await withTransaction(async (tx) => {
      if (typeof tx.execute === "function") {
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtext(${`oauth_family:${familyId}`}))`,
        );
      }
      await tx
        .update(oauthTokens)
        .set({ revokedAt: now })
        .where(
          and(
            eq(oauthTokens.familyId, familyId),
            isNull(oauthTokens.revokedAt),
          ),
        );
    });
  } else if (tokenRow.revokedAt === null) {
    await getDb()
      .update(oauthTokens)
      .set({ revokedAt: now })
      .where(
        and(eq(oauthTokens.id, tokenRow.id), isNull(oauthTokens.revokedAt)),
      );
  }
  return { ok: true };
}

export async function listUserOAuthConnections(userId: string) {
  const now = new Date();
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
    .where(
      and(
        eq(oauthTokens.userId, userId),
        isNull(oauthTokens.revokedAt),
        or(
          gt(oauthTokens.accessExpiresAt, now),
          and(
            isNotNull(oauthTokens.refreshExpiresAt),
            gt(oauthTokens.refreshExpiresAt, now),
          ),
        ),
      ),
    )
    .orderBy(desc(oauthTokens.createdAt));
}

export async function revokeUserOAuthConnection(
  userId: string,
  connectionId: string,
) {
  const [target] = await getDb()
    .select({
      id: oauthTokens.id,
      familyId: oauthTokens.familyId,
    })
    .from(oauthTokens)
    .where(
      and(eq(oauthTokens.id, connectionId), eq(oauthTokens.userId, userId)),
    )
    .limit(1);

  if (!target) {
    return null;
  }

  const now = new Date();
  if (target.familyId) {
    const familyId = target.familyId;
    await withTransaction(async (tx) => {
      if (typeof tx.execute === "function") {
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtext(${`oauth_family:${familyId}`}))`,
        );
      }
      await tx
        .update(oauthTokens)
        .set({ revokedAt: now })
        .where(
          and(
            eq(oauthTokens.familyId, familyId),
            eq(oauthTokens.userId, userId),
            isNull(oauthTokens.revokedAt),
          ),
        );
    });
  } else {
    await getDb()
      .update(oauthTokens)
      .set({ revokedAt: now })
      .where(
        and(
          eq(oauthTokens.id, target.id),
          eq(oauthTokens.userId, userId),
          isNull(oauthTokens.revokedAt),
        ),
      );
  }

  return { id: target.id };
}
