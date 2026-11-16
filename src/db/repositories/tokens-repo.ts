import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { apiTokens } from "@/db/schema";
import {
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
  revokedAt: Date | null;
  lastUsedAt: Date | null;
}

export interface TokenAuthStore {
  findByHash: (tokenHash: string) => Promise<TokenRecord | null>;
  touchLastUsedAt: (tokenId: string, now: Date) => Promise<void>;
}

export interface AuthenticatedTokenContext {
  tokenId: string;
  userId: string;
  scopedProjectId: string | null;
}

export function shouldUpdateLastUsedAt(
  lastUsedAt: Date | null,
  now: Date = new Date(),
): boolean {
  if (!lastUsedAt) {
    return true;
  }
  return now.getTime() - lastUsedAt.getTime() >= LAST_USED_THROTTLE_MS;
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
        revokedAt: apiTokens.revokedAt,
        lastUsedAt: apiTokens.lastUsedAt,
      })
      .from(apiTokens)
      .where(eq(apiTokens.tokenHash, tokenHash))
      .limit(1);

    return rows[0] ?? null;
  },
  async touchLastUsedAt(tokenId: string, now: Date) {
    await getDb()
      .update(apiTokens)
      .set({ lastUsedAt: now })
      .where(eq(apiTokens.id, tokenId));
  },
};

export async function authenticateBearerToken(
  authorizationHeader: string | null | undefined,
): Promise<AuthenticatedTokenContext | null> {
  return authenticateTokenWithStore(authorizationHeader, drizzleTokenStore);
}

export async function createTokenForUser(
  userId: string,
  name: string,
  projectId?: string,
) {
  const generated = generateApiToken();
  const [created] = await getDb()
    .insert(apiTokens)
    .values({
      userId,
      name,
      prefix: generated.prefix,
      tokenHash: generated.tokenHash,
      projectId: projectId ?? null,
    })
    .returning({
      id: apiTokens.id,
      name: apiTokens.name,
      prefix: apiTokens.prefix,
      projectId: apiTokens.projectId,
      lastUsedAt: apiTokens.lastUsedAt,
      revokedAt: apiTokens.revokedAt,
      createdAt: apiTokens.createdAt,
    });

  return {
    token: created,
    plaintext: generated.plaintext,
  };
}

export async function listUserTokens(userId: string) {
  return getDb()
    .select({
      id: apiTokens.id,
      name: apiTokens.name,
      prefix: apiTokens.prefix,
      projectId: apiTokens.projectId,
      lastUsedAt: apiTokens.lastUsedAt,
      revokedAt: apiTokens.revokedAt,
      createdAt: apiTokens.createdAt,
    })
    .from(apiTokens)
    .where(eq(apiTokens.userId, userId))
    .orderBy(desc(apiTokens.createdAt));
}

export async function revokeUserToken(userId: string, tokenId: string) {
  const [revoked] = await getDb()
    .update(apiTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(apiTokens.id, tokenId), eq(apiTokens.userId, userId)))
    .returning({
      id: apiTokens.id,
      revokedAt: apiTokens.revokedAt,
    });

  return revoked ?? null;
}

