import { and, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { sessions, verifications } from "@/db/auth-schema";
import { getDb } from "@/db/client";
import {
  designCommentAttachments,
  designComments,
  oauthAuthCodes,
  oauthClients,
  oauthConsentJtis,
  oauthTokens,
} from "@/db/schema";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface OAuthGcSummary {
  deletedAuthCodes: number;
  deletedTokens: number;
  deletedClients: number;
  deletedConsentJtis: number;
  deletedSessions: number;
  deletedVerifications: number;
}

export interface CommentAttachmentGcSummary {
  prunedAttachments: number;
}

/**
 * Deletes expired OAuth authorization codes, revoked/expired tokens, and
 * unused dormant client registrations past their retention windows.
 */
export async function pruneExpiredOAuthRecords(
  now = new Date(),
): Promise<OAuthGcSummary> {
  const db = getDb();
  const codeCutoff = new Date(now.getTime() - DAY_MS);
  const expiredTokenCutoff = new Date(now.getTime() - 7 * DAY_MS);
  const revokedTokenCutoff = new Date(now.getTime() - 30 * DAY_MS);
  const clientCutoff = new Date(now.getTime() - 90 * DAY_MS);

  const deletedCodes = await db
    .delete(oauthAuthCodes)
    .where(lt(oauthAuthCodes.expiresAt, codeCutoff))
    .returning({ id: oauthAuthCodes.id });

  const deletedTokens = await db
    .delete(oauthTokens)
    .where(
      or(
        and(
          isNotNull(oauthTokens.revokedAt),
          lt(oauthTokens.revokedAt, revokedTokenCutoff),
        ),
        and(
          isNotNull(oauthTokens.refreshExpiresAt),
          lt(oauthTokens.refreshExpiresAt, expiredTokenCutoff),
        ),
        and(
          isNull(oauthTokens.refreshExpiresAt),
          lt(oauthTokens.accessExpiresAt, expiredTokenCutoff),
        ),
      ),
    )
    .returning({ id: oauthTokens.id });

  const deletedConsentJtis = await db
    .delete(oauthConsentJtis)
    .where(lt(oauthConsentJtis.expiresAt, now))
    .returning({ jti: oauthConsentJtis.jti });

  const deletedSessions = await db
    .delete(sessions)
    .where(lt(sessions.expiresAt, codeCutoff))
    .returning({ id: sessions.id });

  const deletedVerifications = await db
    .delete(verifications)
    .where(lt(verifications.expiresAt, codeCutoff))
    .returning({ id: verifications.id });

  const deletedClients = await db
    .delete(oauthClients)
    .where(
      and(
        lt(oauthClients.createdAt, clientCutoff),
        sql`NOT EXISTS (
          SELECT 1 FROM oauth_tokens
          WHERE oauth_tokens.client_id = ${oauthClients.clientId}
            AND (
              oauth_tokens.revoked_at IS NULL
              OR oauth_tokens.created_at > ${clientCutoff}
              OR oauth_tokens.revoked_at > ${clientCutoff}
            )
        )`,
        sql`NOT EXISTS (
          SELECT 1 FROM oauth_auth_codes
          WHERE oauth_auth_codes.client_id = ${oauthClients.clientId}
            AND oauth_auth_codes.expires_at > ${now}
        )`,
      ),
    )
    .returning({ id: oauthClients.id });

  return {
    deletedAuthCodes: deletedCodes.length,
    deletedTokens: deletedTokens.length,
    deletedClients: deletedClients.length,
    deletedConsentJtis: deletedConsentJtis.length,
    deletedSessions: deletedSessions.length,
    deletedVerifications: deletedVerifications.length,
  };
}

/**
 * Clears raw base64 binary blobs from comment attachments whose parent review
 * comment has been resolved for more than 30 days while keeping metadata intact.
 */
export async function pruneResolvedCommentAttachments(
  now = new Date(),
): Promise<CommentAttachmentGcSummary> {
  const db = getDb();
  const cutoff = new Date(now.getTime() - 30 * DAY_MS);

  const updated = await db
    .update(designCommentAttachments)
    .set({ dataBase64: null, sizeBytes: 0 })
    .where(
      and(
        isNotNull(designCommentAttachments.dataBase64),
        sql`EXISTS (
          SELECT 1 FROM ${designComments}
          WHERE ${designComments.id} = ${designCommentAttachments.commentId}
            AND ${designComments.status} = 'resolved'
            AND ${designComments.resolvedAt} IS NOT NULL
            AND ${designComments.resolvedAt} < ${cutoff}
            AND (
              ${designComments.batchId} IS NULL
              OR NOT EXISTS (
                SELECT 1 FROM ${designComments} sib
                WHERE sib.batch_id = ${designComments.batchId}
                  AND (sib.status = 'open' OR sib.resolved_at IS NULL OR sib.resolved_at >= ${cutoff})
              )
            )
        )`,
      ),
    )
    .returning({ id: designCommentAttachments.id });

  return {
    prunedAttachments: updated.length,
  };
}
