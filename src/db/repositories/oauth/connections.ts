import { and, desc, eq, gt, isNotNull, isNull, or, sql } from "drizzle-orm";
import { hashOAuthValue } from "@/core/oauth";
import { getDb, withTransaction } from "@/db/client";
import {
  validateClientSecretIfRequired,
  type ClientAuthMethodUsed,
} from "@/db/repositories/oauth/types";
import { oauthClients, oauthTokens } from "@/db/schema";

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
      params.clientSecret ||
      (params.authMethodUsed && params.authMethodUsed !== "none")
    ) {
      return { ok: false, error: "invalid_client" };
    }
  } else if (
    params.clientSecret ||
    (params.authMethodUsed && params.authMethodUsed !== "none")
  ) {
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
      return { ok: true };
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
          sql`SELECT pg_advisory_xact_lock(hashtextextended(${`oauth_family:${familyId}`}, 0))`,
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
          sql`SELECT pg_advisory_xact_lock(hashtextextended(${`oauth_family:${familyId}`}, 0))`,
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
