import { and, count, desc, eq, gt, isNotNull, isNull, or, sql } from "drizzle-orm";
import { getDb, withTransaction } from "@/db/client";
import { apiTokens, oauthTokens, projects, users } from "@/db/schema";
import { awaitForUpdate } from "@/db/tx-helpers";
import type {
  TokenRevealConflictCode,
  TokenScope,
} from "@/lib/schemas/token";
import {
  decryptApiToken,
  encryptApiToken,
  extractBearerToken,
  generateApiToken,
  hashToken,
  verifyTokenHash,
} from "@/lib/tokens";

const LAST_USED_THROTTLE_MS = 60_000;

export interface TokenRecord {
  id: string;
  userId: string;
  projectId: string | null;
  tokenHash: string;
  scopes?: string[];
  lastUsedByScope?: Record<string, string>;
  revokedAt: Date | null;
  lastUsedAt: Date | null;
}

export interface TokenAuthStore {
  findByHash: (tokenHash: string) => Promise<TokenRecord | null>;
  touchLastUsedAt: (
    tokenId: string,
    now: Date,
    scope?: TokenScope,
  ) => Promise<void>;
}

export interface AuthenticatedTokenContext {
  tokenId: string;
  userId: string;
  scopedProjectId: string | null;
  scopes?: TokenScope[];
}

export type ScopedTokenAuthResult =
  | { ok: true; context: AuthenticatedTokenContext }
  | { ok: false; status: 401 | 403; code: "UNAUTHORIZED" | "FORBIDDEN_SCOPE" };

function normalizeScopes(scopes?: readonly string[]): TokenScope[] {
  if (!scopes || scopes.length === 0) {
    return ["vibekit"];
  }
  const valid = scopes.filter(
    (s): s is TokenScope => s === "vibekit" || s === "designkit",
  );
  return valid.length > 0 ? [...new Set(valid)] : ["vibekit"];
}

export function shouldUpdateLastUsedAt(
  lastUsedAt: Date | null,
  now: Date = new Date(),
): boolean {
  if (!lastUsedAt || Number.isNaN(lastUsedAt.getTime())) {
    return true;
  }
  return now.getTime() - lastUsedAt.getTime() >= LAST_USED_THROTTLE_MS;
}

export async function authenticateTokenWithStoreForScope(
  authorizationHeader: string | null | undefined,
  requiredScope: TokenScope,
  store: TokenAuthStore,
  now: Date = new Date(),
): Promise<ScopedTokenAuthResult> {
  const plaintext = extractBearerToken(authorizationHeader);
  if (!plaintext) {
    return { ok: false, status: 401, code: "UNAUTHORIZED" };
  }

  const candidateHash = hashToken(plaintext);
  const record = await store.findByHash(candidateHash);
  if (!record || record.revokedAt !== null) {
    return { ok: false, status: 401, code: "UNAUTHORIZED" };
  }

  if (!verifyTokenHash(plaintext, record.tokenHash)) {
    return { ok: false, status: 401, code: "UNAUTHORIZED" };
  }

  const scopes = normalizeScopes(record.scopes);
  if (!scopes.includes(requiredScope)) {
    return { ok: false, status: 403, code: "FORBIDDEN_SCOPE" };
  }

  const lastScopeUsedRaw = record.lastUsedByScope?.[requiredScope];
  const lastScopeUsed = lastScopeUsedRaw ? new Date(lastScopeUsedRaw) : null;
  if (
    shouldUpdateLastUsedAt(record.lastUsedAt, now) ||
    shouldUpdateLastUsedAt(lastScopeUsed, now)
  ) {
    await store.touchLastUsedAt(record.id, now, requiredScope);
  }

  return {
    ok: true,
    context: {
      tokenId: record.id,
      userId: record.userId,
      scopedProjectId: record.projectId,
      scopes,
    },
  };
}

export async function authenticateTokenWithStore(
  authorizationHeader: string | null | undefined,
  store: TokenAuthStore,
  now: Date = new Date(),
): Promise<AuthenticatedTokenContext | null> {
  const plaintext = extractBearerToken(authorizationHeader);
  if (!plaintext) {
    return null;
  }

  const candidateHash = hashToken(plaintext);
  const record = await store.findByHash(candidateHash);
  if (!record || record.revokedAt !== null) {
    return null;
  }

  if (!verifyTokenHash(plaintext, record.tokenHash)) {
    return null;
  }

  if (shouldUpdateLastUsedAt(record.lastUsedAt, now)) {
    await store.touchLastUsedAt(record.id, now);
  }

  return {
    tokenId: record.id,
    userId: record.userId,
    scopedProjectId: record.projectId,
  };
}

const drizzleTokenStore: TokenAuthStore = {
  async findByHash(tokenHash: string) {
    const rows = await getDb()
      .select({
        id: apiTokens.id,
        userId: apiTokens.userId,
        projectId: apiTokens.projectId,
        tokenHash: apiTokens.tokenHash,
        scopes: apiTokens.scopes,
        lastUsedByScope: apiTokens.lastUsedByScope,
        revokedAt: apiTokens.revokedAt,
        lastUsedAt: apiTokens.lastUsedAt,
      })
      .from(apiTokens)
      .where(eq(apiTokens.tokenHash, tokenHash))
      .limit(1);

    return rows[0] ?? null;
  },
  async touchLastUsedAt(tokenId: string, now: Date, scope?: TokenScope) {
    if (scope) {
      const iso = now.toISOString();
      await getDb()
        .update(apiTokens)
        .set({
          lastUsedAt: now,
          lastUsedByScope: sql`COALESCE(${apiTokens.lastUsedByScope}, '{}'::jsonb) || ${JSON.stringify({ [scope]: iso })}::jsonb`,
        })
        .where(eq(apiTokens.id, tokenId));
      return;
    }
    await getDb()
      .update(apiTokens)
      .set({ lastUsedAt: now })
      .where(eq(apiTokens.id, tokenId));
  },
};

export async function authenticateBearerToken(
  authorizationHeader: string | null | undefined,
): Promise<AuthenticatedTokenContext | null> {
  const result = await authenticateTokenWithStoreForScope(
    authorizationHeader,
    "vibekit",
    drizzleTokenStore,
  );
  return result.ok ? result.context : null;
}

export async function authenticateBearerTokenForScope(
  authorizationHeader: string | null | undefined,
  requiredScope: TokenScope,
): Promise<ScopedTokenAuthResult> {
  return authenticateTokenWithStoreForScope(
    authorizationHeader,
    requiredScope,
    drizzleTokenStore,
  );
}

const publicTokenColumns = {
  id: apiTokens.id,
  name: apiTokens.name,
  prefix: apiTokens.prefix,
  projectId: apiTokens.projectId,
  scopes: apiTokens.scopes,
  lastUsedByScope: apiTokens.lastUsedByScope,
  lastUsedAt: apiTokens.lastUsedAt,
  revokedAt: apiTokens.revokedAt,
  createdAt: apiTokens.createdAt,
  canReveal: sql<boolean>`(${apiTokens.encryptedToken} IS NOT NULL)`.mapWith(
    Boolean,
  ),
};

export type RevealTokenResult =
  | { ok: true; plaintext: string }
  | { ok: false; code: "NOT_FOUND" }
  | {
      ok: false;
      code: TokenRevealConflictCode;
      message: string;
    };

export const MAX_ACTIVE_TOKENS_PER_USER = 50;

export async function createTokenForUserTx(params: {
  userId: string;
  name: string;
  projectId?: string;
  scopes?: TokenScope[];
}) {
  return withTransaction(async (tx) => {
    const [user] = await awaitForUpdate(
      tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, params.userId))
        .limit(1),
    );
    if (!user) {
      return {
        ok: false as const,
        code: "NOT_FOUND" as const,
        message: "Pengguna tidak ditemukan.",
      };
    }

    const [activeCount] = await tx
      .select({ total: count() })
      .from(apiTokens)
      .where(
        and(eq(apiTokens.userId, params.userId), isNull(apiTokens.revokedAt)),
      );
    if (Number(activeCount?.total ?? 0) >= MAX_ACTIVE_TOKENS_PER_USER) {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message: `Batas maksimal ${MAX_ACTIVE_TOKENS_PER_USER} token aktif per akun tercapai. Cabut token lama terlebih dahulu.`,
      };
    }

    if (params.projectId) {
      const [ownedProject] = await tx
        .select({ id: projects.id })
        .from(projects)
        .where(
          and(
            eq(projects.id, params.projectId),
            eq(projects.userId, params.userId),
          ),
        )
        .limit(1);
      if (!ownedProject) {
        return {
          ok: false as const,
          code: "NOT_FOUND" as const,
          message: "Project tidak ditemukan.",
        };
      }
    }

    const generated = generateApiToken();
    const encryptedToken = encryptApiToken(generated.plaintext);
    const normalizedScopes = normalizeScopes(params.scopes);
    const [created] = await tx
      .insert(apiTokens)
      .values({
        userId: params.userId,
        name: params.name,
        prefix: generated.prefix,
        tokenHash: generated.tokenHash,
        encryptedToken,
        projectId: params.projectId ?? null,
        scopes: normalizedScopes,
      })
      .returning(publicTokenColumns);

    return {
      ok: true as const,
      token: created,
      plaintext: generated.plaintext,
    };
  });
}

export async function createTokenForUser(
  userId: string,
  name: string,
  projectId?: string,
  scopes: TokenScope[] = ["vibekit"],
) {
  const generated = generateApiToken();
  const encryptedToken = encryptApiToken(generated.plaintext);
  const normalizedScopes = normalizeScopes(scopes);
  const [created] = await getDb()
    .insert(apiTokens)
    .values({
      userId,
      name,
      prefix: generated.prefix,
      tokenHash: generated.tokenHash,
      encryptedToken,
      projectId: projectId ?? null,
      scopes: normalizedScopes,
    })
    .returning(publicTokenColumns);

  return {
    token: created,
    plaintext: generated.plaintext,
  };
}

export async function listUserTokens(userId: string) {
  return getDb()
    .select(publicTokenColumns)
    .from(apiTokens)
    .where(and(eq(apiTokens.userId, userId), isNull(apiTokens.revokedAt)))
    .orderBy(desc(apiTokens.createdAt));
}

export async function revealUserToken(
  userId: string,
  tokenId: string,
): Promise<RevealTokenResult> {
  const rows = await getDb()
    .select({
      id: apiTokens.id,
      encryptedToken: apiTokens.encryptedToken,
    })
    .from(apiTokens)
    .where(
      and(
        eq(apiTokens.id, tokenId),
        eq(apiTokens.userId, userId),
        isNull(apiTokens.revokedAt),
      ),
    )
    .limit(1);

  const row = rows[0];
  if (!row) {
    return { ok: false, code: "NOT_FOUND" };
  }

  if (!row.encryptedToken) {
    return {
      ok: false,
      code: "LEGACY_TOKEN_UNRECOVERABLE",
      message:
        "Token ini dibuat sebelum fitur simpan terenkripsi. Klik Buat Ulang agar token baru dapat dilihat dan disalin kembali kapan saja.",
    };
  }

  try {
    return {
      ok: true,
      plaintext: decryptApiToken(row.encryptedToken),
    };
  } catch {
    return {
      ok: false,
      code: "DECRYPTION_FAILED",
      message:
        "Token tidak dapat didekripsi dengan kunci server saat ini. Klik Buat Ulang untuk memperbarui nilai token ini.",
    };
  }
}

export async function rotateUserToken(userId: string, tokenId: string) {
  const generated = generateApiToken();
  const encryptedToken = encryptApiToken(generated.plaintext);

  const [updated] = await getDb()
    .update(apiTokens)
    .set({
      prefix: generated.prefix,
      tokenHash: generated.tokenHash,
      encryptedToken,
    })
    .where(
      and(
        eq(apiTokens.id, tokenId),
        eq(apiTokens.userId, userId),
        isNull(apiTokens.revokedAt),
      ),
    )
    .returning(publicTokenColumns);

  if (!updated) {
    return null;
  }

  return {
    token: updated,
    plaintext: generated.plaintext,
  };
}

export async function updateTokenScopesForUser(
  userId: string,
  tokenId: string,
  scopes: TokenScope[],
) {
  const normalizedScopes = normalizeScopes(scopes);
  const [updated] = await getDb()
    .update(apiTokens)
    .set({ scopes: normalizedScopes })
    .where(
      and(
        eq(apiTokens.id, tokenId),
        eq(apiTokens.userId, userId),
        isNull(apiTokens.revokedAt),
      ),
    )
    .returning(publicTokenColumns);

  return updated ?? null;
}

export async function hasUserConnectedScope(
  userId: string,
  scope: TokenScope,
): Promise<boolean> {
  const rows = await listUserTokens(userId);
  const hasUsedStaticToken = rows.some((row) => {
    if (row.lastUsedByScope?.[scope]) {
      return true;
    }
    return (
      scope === "vibekit" &&
      row.scopes.includes("vibekit") &&
      row.lastUsedAt !== null &&
      Object.keys(row.lastUsedByScope ?? {}).length === 0
    );
  });
  if (hasUsedStaticToken) {
    return true;
  }

  const now = new Date();
  const activeOAuthRows = await getDb()
    .select({ scopes: oauthTokens.scopes })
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
    );
  return activeOAuthRows.some((row) => row.scopes.includes(scope));
}

export async function revokeUserToken(userId: string, tokenId: string) {
  const [deleted] = await getDb()
    .delete(apiTokens)
    .where(and(eq(apiTokens.id, tokenId), eq(apiTokens.userId, userId)))
    .returning({
      id: apiTokens.id,
    });

  return deleted ?? null;
}

