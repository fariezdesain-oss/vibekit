import { and, asc, eq, inArray, sql } from "drizzle-orm";
import {
  pickNextDesignWork,
  STALE_DESIGN_CLAIM_MS,
} from "@/core/design-work-picker";
import { getDb, withTransaction } from "@/db/client";
import { recordEventInTx } from "@/db/repositories/events-repo";
import {
  designCommentAttachments,
  designComments,
  designPages,
  designProjects,
  projects,
} from "@/db/schema";
import { awaitForKeyShare, awaitForUpdate } from "@/db/tx-helpers";
import { WHOLE_PAGE_COMMENT_VK_ID } from "@/design/comment-api";

export async function claimNextDesignWorkTx(userId: string, projectId: string) {
  const txResult = await withTransaction(async (tx) => {
    const [project] = await awaitForKeyShare(
      tx
        .select()
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
        .limit(1),
    );
    if (!project) return { ok: false as const, code: "NOT_FOUND" as const };

    const [design] = await awaitForKeyShare(
      tx
        .select({ id: designProjects.id, status: designProjects.status })
        .from(designProjects)
        .where(eq(designProjects.projectId, projectId))
        .limit(1),
    );
    if (!design) {
      return { ok: false as const, code: "DESIGN_NOT_READY" as const };
    }
    if (design.status !== "building") {
      return {
        ok: false as const,
        code: "FORBIDDEN_STAGE" as const,
        currentStatus: design.status,
      };
    }

    const now = new Date();
    const staleCutoff = new Date(now.getTime() - STALE_DESIGN_CLAIM_MS);

    const locked = await tx.execute<{
      id: string;
      work_type: "revise" | "draft";
    }>(sql`
      SELECT dp.id,
             CASE WHEN dp.status = 'revising' OR EXISTS (
               SELECT 1 FROM design_comments dc
               WHERE dc.page_id = dp.id AND dc.status = 'open'
             ) THEN 'revise' ELSE 'draft' END AS work_type
      FROM design_pages dp
      WHERE dp.project_id = ${projectId}
        AND (dp.claimed_at IS NULL OR dp.claimed_at < ${staleCutoff})
        AND (
          dp.status = 'revising'
          OR EXISTS (
            SELECT 1 FROM design_comments dc
            WHERE dc.page_id = dp.id AND dc.status = 'open'
          )
          OR dp.status = 'planned'
        )
      ORDER BY
        CASE
          WHEN EXISTS (
            SELECT 1 FROM design_comments dc
            WHERE dc.page_id = dp.id AND dc.status = 'open'
          ) THEN 0
          WHEN dp.status = 'revising' THEN 1
          ELSE 2
        END ASC,
        COALESCE(
          (SELECT MIN(dc.created_at) FROM design_comments dc WHERE dc.page_id = dp.id AND dc.status = 'open'),
          '9999-12-31'::timestamptz
        ) ASC,
        dp.position ASC
      LIMIT 1
      FOR UPDATE OF dp SKIP LOCKED
    `);

    const chosen = locked.rows[0];
    if (!chosen) {
      const allPages = await tx
        .select()
        .from(designPages)
        .where(eq(designPages.projectId, projectId))
        .orderBy(asc(designPages.position));
      const openRows = await tx
        .select({
          pageId: designComments.pageId,
          createdAt: designComments.createdAt,
        })
        .from(designComments)
        .innerJoin(designPages, eq(designComments.pageId, designPages.id))
        .where(
          and(
            eq(designPages.projectId, projectId),
            eq(designComments.status, "open"),
          ),
        );

      const byPage = new Map<string, { count: number; oldest: Date | null }>();
      for (const r of openRows) {
        const cur = byPage.get(r.pageId) ?? { count: 0, oldest: null };
        cur.count += 1;
        if (!cur.oldest || r.createdAt < cur.oldest) cur.oldest = r.createdAt;
        byPage.set(r.pageId, cur);
      }

      const picked = pickNextDesignWork(
        allPages.map((p) => ({
          id: p.id,
          key: p.key,
          position: p.position,
          status: p.status,
          claimedAt: p.claimedAt,
          openCommentCount: byPage.get(p.id)?.count ?? 0,
          oldestOpenCommentAt: byPage.get(p.id)?.oldest ?? null,
        })),
        now,
      );

      return {
        ok: true as const,
        project,
        work: null,
        reason: picked.type === null ? picked.reason : ("waiting_review" as const),
      };
    }

    const [claimedPage] = await tx
      .update(designPages)
      .set({ claimedAt: now, updatedAt: now })
      .where(eq(designPages.id, chosen.id))
      .returning();

    if (claimedPage) {
      await recordEventInTx(tx, projectId, "design.page_claimed", {
        pageKey: claimedPage.key,
        workType: chosen.work_type,
        claimedAt: now.toISOString(),
      });
    }

    return {
      ok: true as const,
      project,
      claimed: {
        workType: chosen.work_type,
        page: claimedPage,
      },
    };
  });

  if (!txResult.ok) {
    return txResult;
  }
  if (!("claimed" in txResult) || !txResult.claimed) {
    return {
      ok: true as const,
      project: txResult.project,
      work: null,
      reason: txResult.reason,
    };
  }

  const { workType, page: claimedPage } = txResult.claimed;
  const db = getDb();

  const comments =
    workType === "revise"
      ? await db
          .select()
          .from(designComments)
          .where(
            and(
              eq(designComments.pageId, claimedPage.id),
              eq(designComments.status, "open"),
            ),
          )
          .orderBy(asc(designComments.createdAt))
      : [];

  const commentIds = comments.map((c) => c.id);
  const openCommentIdSet = new Set(commentIds);
  const batchIds =
    workType === "revise"
      ? Array.from(
          new Set(
            comments
              .map((c) => c.batchId)
              .filter((bid): bid is string => typeof bid === "string" && bid.length > 0),
          ),
        )
      : [];
  const batchSiblings =
    batchIds.length > 0
      ? await db
          .select({ id: designComments.id, batchId: designComments.batchId })
          .from(designComments)
          .where(inArray(designComments.batchId, batchIds))
      : [];

  const firstOpenByBatch = new Map<string, string>();
  for (const c of comments) {
    if (c.batchId && !firstOpenByBatch.has(c.batchId)) {
      firstOpenByBatch.set(c.batchId, c.id);
    }
  }
  const batchBySiblingId = new Map<string, string>();
  for (const sib of batchSiblings) {
    if (sib.batchId) batchBySiblingId.set(sib.id, sib.batchId);
  }

  const attachmentCommentIds = Array.from(
    new Set([...commentIds, ...batchSiblings.map((s) => s.id)]),
  );
  const commentAttachments =
    workType === "revise" && attachmentCommentIds.length > 0
      ? await db
          .select()
          .from(designCommentAttachments)
          .where(inArray(designCommentAttachments.commentId, attachmentCommentIds))
          .orderBy(asc(designCommentAttachments.createdAt))
      : [];

  return {
    ok: true as const,
    project: txResult.project,
    work: {
      type: workType,
      page: claimedPage,
      comments,
      commentAttachments: commentAttachments.map((row) => {
        const siblingBatchId = batchBySiblingId.get(row.commentId);
        const resolvedCommentId =
          !openCommentIdSet.has(row.commentId) && siblingBatchId
            ? (firstOpenByBatch.get(siblingBatchId) ?? row.commentId)
            : row.commentId;
        return {
          id: row.id,
          commentId: resolvedCommentId,
          projectId: row.projectId,
          filename: row.filename,
          mimeType: row.mimeType,
          kind: row.kind,
          sizeBytes: row.sizeBytes,
          dataBase64: row.dataBase64,
          textContent: row.textContent,
          createdAt: row.createdAt.toISOString(),
        };
      }),
    },
  };
}

export async function setDesignPageApprovalTx(params: {
  userId: string;
  projectId: string;
  pageKey: string;
  action: "approve" | "request_revision";
}) {
  return withTransaction(async (tx) => {
    const [project] = await awaitForUpdate(
      tx
        .select({ id: projects.id })
        .from(projects)
        .where(
          and(eq(projects.id, params.projectId), eq(projects.userId, params.userId)),
        )
        .limit(1),
    );
    if (!project) {
      return {
        ok: false as const,
        code: "NOT_FOUND" as const,
        message: "Project tidak ditemukan.",
      };
    }

    const [design] = await awaitForUpdate(
      tx
        .select({ id: designProjects.id, status: designProjects.status })
        .from(designProjects)
        .where(eq(designProjects.projectId, params.projectId))
        .limit(1),
    );

    const [page] = await awaitForUpdate(
      tx
        .select()
        .from(designPages)
        .where(
          and(
            eq(designPages.projectId, params.projectId),
            eq(designPages.key, params.pageKey),
          ),
        )
        .limit(1),
    );
    if (!page) {
      return {
        ok: false as const,
        code: "NOT_FOUND" as const,
        message: "Halaman desain tidak ditemukan.",
      };
    }

    if (!design) {
      return {
        ok: false as const,
        code: "NOT_FOUND" as const,
        message: "Desain tidak ditemukan.",
      };
    }

    if (params.action === "approve" && design.status !== "building") {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message: `Halaman hanya bisa disetujui saat desain berstatus "building" (saat ini: "${design.status}").`,
      };
    }
    if (
      params.action === "request_revision" &&
      design.status !== "building" &&
      design.status !== "done"
    ) {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message: `Permintaan revisi hanya tersedia saat desain berstatus "building" atau "done" (saat ini: "${design.status}").`,
      };
    }

    if (params.action === "approve") {
      if (page.status === "planned" || !page.html) {
        return {
          ok: false as const,
          code: "CONFLICT" as const,
          message:
            "Halaman belum bisa disetujui karena belum pernah dibuat (masih planned).",
        };
      }
      const [openComment] = await tx
        .select({ id: designComments.id })
        .from(designComments)
        .where(
          and(
            eq(designComments.pageId, page.id),
            eq(designComments.status, "open"),
          ),
        )
        .limit(1);
      if (openComment) {
        return {
          ok: false as const,
          code: "CONFLICT" as const,
          message:
            "Masih ada komentar terbuka pada halaman ini. Selesaikan semua komentar terlebih dahulu.",
        };
      }
    } else if (page.status === "planned") {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message:
          "Halaman belum bisa diminta revisi karena belum dibuat oleh agent.",
      };
    }

    const now = new Date();
    if (params.action === "request_revision" && design?.status === "done") {
      await tx
        .update(designProjects)
        .set({ status: "building", updatedAt: now })
        .where(eq(designProjects.id, design.id));
      await recordEventInTx(tx, params.projectId, "design.status_changed", {
        status: "building",
        source: "revision_request",
      });
    }

    const nextStatus = params.action === "approve" ? "approved" : "revising";
    const [updated] = await tx
      .update(designPages)
      .set({
        status: nextStatus,
        claimedAt: null,
        updatedAt: now,
      })
      .where(eq(designPages.id, page.id))
      .returning();

    if (!updated) {
      return {
        ok: false as const,
        code: "NOT_FOUND" as const,
        message: "Halaman desain tidak ditemukan.",
      };
    }

    await recordEventInTx(tx, params.projectId, "design.page_status_changed", {
      pageKey: updated.key,
      status: updated.status,
    });

    return { ok: true as const, page: updated };
  });
}

export async function releaseDesignPageClaimTx(params: {
  userId: string;
  projectId: string;
  pageKey: string;
}) {
  return withTransaction(async (tx) => {
    const [project] = await awaitForUpdate(
      tx
        .select({ id: projects.id })
        .from(projects)
        .where(
          and(eq(projects.id, params.projectId), eq(projects.userId, params.userId)),
        )
        .limit(1),
    );
    if (!project) {
      return {
        ok: false as const,
        code: "NOT_FOUND" as const,
        message: "Project tidak ditemukan.",
      };
    }

    const [page] = await awaitForUpdate(
      tx
        .select()
        .from(designPages)
        .where(
          and(
            eq(designPages.projectId, params.projectId),
            eq(designPages.key, params.pageKey),
          ),
        )
        .limit(1),
    );
    if (!page) {
      return {
        ok: false as const,
        code: "NOT_FOUND" as const,
        message: "Halaman desain tidak ditemukan.",
      };
    }

    const now = new Date();
    const [updated] = await tx
      .update(designPages)
      .set({
        claimedAt: null,
        updatedAt: now,
      })
      .where(eq(designPages.id, page.id))
      .returning();

    await recordEventInTx(tx, params.projectId, "design.page_claim_released", {
      pageKey: page.key,
    });

    return { ok: true as const, page: updated ?? page };
  });
}

export async function completeOrReopenDesignTx(params: {
  userId: string;
  projectId: string;
  action: "complete" | "reopen";
  pageKeys?: readonly string[];
  note?: string;
}) {
  return withTransaction(async (tx) => {
    const [project] = await awaitForUpdate(
      tx
        .select({ id: projects.id })
        .from(projects)
        .where(
          and(eq(projects.id, params.projectId), eq(projects.userId, params.userId)),
        )
        .limit(1),
    );
    if (!project) return { ok: false as const, code: "NOT_FOUND" as const, message: "Project tidak ditemukan." };

    const [design] = await awaitForUpdate(
      tx
        .select()
        .from(designProjects)
        .where(eq(designProjects.projectId, params.projectId))
        .limit(1),
    );
    if (!design) return { ok: false as const, code: "NOT_FOUND" as const, message: "Desain tidak ditemukan." };

    const now = new Date();
    const requestedKeys =
      params.action === "reopen" && params.pageKeys
        ? [...new Set(params.pageKeys)]
        : [];
    const trimmedNote = params.note?.trim() ?? "";

    if (params.action === "complete") {
      if (design.status !== "building") {
        return {
          ok: false as const,
          code: "CONFLICT" as const,
          message: `Desain hanya bisa diselesaikan saat status "building" (saat ini: "${design.status}").`,
        };
      }

      const pages = await tx
        .select({ id: designPages.id, status: designPages.status })
        .from(designPages)
        .where(eq(designPages.projectId, params.projectId));

      if (pages.length === 0 || pages.some((p) => p.status === "planned" || p.status === "revising")) {
        return {
          ok: false as const,
          code: "CONFLICT" as const,
          message: "Semua halaman harus berstatus drafted atau approved (tidak boleh planned atau revising) sebelum menyelesaikan desain.",
        };
      }

      const openComments = await tx
        .select({ id: designComments.id })
        .from(designComments)
        .innerJoin(designPages, eq(designComments.pageId, designPages.id))
        .where(
          and(
            eq(designPages.projectId, params.projectId),
            eq(designComments.status, "open"),
          ),
        )
        .limit(1);

      if (openComments.length > 0) {
        return {
          ok: false as const,
          code: "CONFLICT" as const,
          message: "Masih ada komentar terbuka. Selesaikan seluruh komentar sebelum menyelesaikan desain.",
        };
      }

      if (pages.some((p) => p.status === "drafted")) {
        await tx
          .update(designPages)
          .set({ status: "approved", claimedAt: null, updatedAt: now })
          .where(
            and(
              eq(designPages.projectId, params.projectId),
              eq(designPages.status, "drafted"),
            ),
          );
      }
    } else {
      if (design.status !== "done") {
        return {
          ok: false as const,
          code: "CONFLICT" as const,
          message: `Desain hanya bisa dibuka ulang untuk revisi dari status "done" (saat ini: "${design.status}").`,
        };
      }

      if (requestedKeys.length > 0) {
        const allPages = await tx
          .select({
            id: designPages.id,
            key: designPages.key,
            title: designPages.title,
            status: designPages.status,
            version: designPages.version,
          })
          .from(designPages)
          .where(eq(designPages.projectId, params.projectId));

        const pageByKey = new Map(allPages.map((p) => [p.key, p]));
        const missingKeys = requestedKeys.filter((key) => !pageByKey.has(key));
        if (missingKeys.length > 0) {
          return {
            ok: false as const,
            code: "VALIDATION_FAILED" as const,
            message: `Halaman desain tidak ditemukan: ${missingKeys.join(", ")}.`,
          };
        }

        const targetPages = requestedKeys.map((key) => pageByKey.get(key)!);
        const plannedKeys = targetPages
          .filter((p) => p.status === "planned")
          .map((p) => p.key);
        if (plannedKeys.length > 0) {
          return {
            ok: false as const,
            code: "CONFLICT" as const,
            message: `Halaman belum dibuat oleh agent sehingga belum bisa direvisi: ${plannedKeys.join(", ")}.`,
          };
        }

        const targetIds = targetPages.map((p) => p.id);
        await tx
          .update(designPages)
          .set({
            status: "revising",
            claimedAt: null,
            updatedAt: now,
          })
          .where(
            and(
              eq(designPages.projectId, params.projectId),
              inArray(designPages.id, targetIds),
            ),
          );

        await recordEventInTx(
          tx,
          params.projectId,
          "design.pages_reopened",
          {
            pageKeys: requestedKeys,
            hasNote: trimmedNote.length >= 2,
          },
        );

        if (trimmedNote.length >= 2) {
          await tx.insert(designComments).values(
            targetPages.map((page) => ({
              pageId: page.id,
              vkId: WHOLE_PAGE_COMMENT_VK_ID,
              tag: "screen",
              textSnippet: page.title.slice(0, 80),
              rect: { x: 24, y: 24, width: 140, height: 56 },
              fromVersion: page.version,
              text: trimmedNote,
              status: "open" as const,
              createdAt: now,
            })),
          );
        }
      }
    }

    const nextStatus = params.action === "complete" ? "done" : "building";
    const [updated] = await tx
      .update(designProjects)
      .set({ status: nextStatus, updatedAt: now })
      .where(eq(designProjects.id, design.id))
      .returning();

    await tx
      .update(projects)
      .set({ updatedAt: now })
      .where(eq(projects.id, params.projectId));

    await recordEventInTx(tx, params.projectId, "design.status_changed", {
      status: nextStatus,
      ...(params.action === "reopen" ? { revisedPageKeys: requestedKeys } : {}),
    });

    return {
      ok: true as const,
      design: updated,
      revisedPages: requestedKeys,
    };
  });
}
