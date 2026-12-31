import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, inArray, isNotNull, ne, or, sql } from "drizzle-orm";
import {
  MAX_COMMENT_ATTACHMENTS,
  MAX_COMMENT_ATTACHMENTS_PER_PROJECT,
  MAX_COMMENT_ATTACHMENTS_PROJECT_BYTES,
  type DesignAttachmentKind,
  type DesignCommentAttachmentMeta,
  type DesignCommentAttachmentRecord,
} from "@/core/design-comment-attachments";
import { getDb, withTransaction } from "@/db/client";
import { awaitForUpdate } from "@/db/tx-helpers";
import {
  deleteDesignCommentEventsInTx,
  recordEventInTx,
} from "@/db/repositories/events-repo";
import {
  designCommentAttachments,
  designComments,
  designPages,
  designProjects,
  projects,
  type DesignCommentRect,
} from "@/db/schema";
import type {
  DesignCommentStatus,
  DesignProjectStatus,
} from "@/lib/schemas/design";

export interface CommentAttachmentInsertInput {
  filename: string;
  mimeType: string;
  kind: DesignAttachmentKind;
  sizeBytes: number;
  dataBase64: string | null;
  textContent: string | null;
}

function mapAttachmentRowToMeta(row: {
  id: string;
  filename: string;
  mimeType: string;
  kind: DesignAttachmentKind;
  sizeBytes: number;
  createdAt: Date;
  hasBinaryBlob?: boolean;
}): DesignCommentAttachmentMeta {
  return {
    id: row.id,
    filename: row.filename,
    mimeType: row.mimeType,
    kind: row.kind,
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt.toISOString(),
    ...(row.hasBinaryBlob !== undefined
      ? { hasBinaryBlob: row.hasBinaryBlob }
      : {}),
  };
}

function mapAttachmentRowToRecord(row: {
  id: string;
  commentId: string;
  projectId: string;
  filename: string;
  mimeType: string;
  kind: DesignAttachmentKind;
  sizeBytes: number;
  dataBase64: string | null;
  textContent: string | null;
  createdAt: Date;
}): DesignCommentAttachmentRecord {
  return {
    ...mapAttachmentRowToMeta(row),
    commentId: row.commentId,
    projectId: row.projectId,
    dataBase64: row.dataBase64,
    textContent: row.textContent,
  };
}

export const MAX_OPEN_COMMENTS_PER_PAGE = 50;
const MAX_OPEN_COMMENTS_PER_PROJECT = 4_000; // 80 max pages * 50 open comments/page

export async function listDesignCommentsForProject(params: {
  userId: string;
  projectId: string;
  pageKey?: string;
  status?: DesignCommentStatus;
  resolvedLimit?: number;
}) {
  const [project] = await getDb()
    .select({ id: projects.id })
    .from(projects)
    .where(
      and(eq(projects.id, params.projectId), eq(projects.userId, params.userId)),
    )
    .limit(1);
  if (!project) return null;

  const baseConditions = [eq(designPages.projectId, params.projectId)];
  if (params.pageKey) baseConditions.push(eq(designPages.key, params.pageKey));

  const queryComments = (statusFilter: DesignCommentStatus, limit: number) =>
    getDb()
      .select({
        id: designComments.id,
        pageId: designComments.pageId,
        batchId: designComments.batchId,
        pageKey: designPages.key,
        pageTitle: designPages.title,
        vkId: designComments.vkId,
        tag: designComments.tag,
        textSnippet: designComments.textSnippet,
        rect: designComments.rect,
        fromVersion: designComments.fromVersion,
        text: designComments.text,
        status: designComments.status,
        resolutionNote: designComments.resolutionNote,
        resolvedAt: designComments.resolvedAt,
        createdAt: designComments.createdAt,
      })
      .from(designComments)
      .innerJoin(designPages, eq(designComments.pageId, designPages.id))
      .where(and(...baseConditions, eq(designComments.status, statusFilter)))
      .orderBy(
        ...(statusFilter === "resolved"
          ? [desc(designComments.resolvedAt), asc(designComments.createdAt)]
          : [asc(designComments.createdAt)]),
      )
      .limit(limit);

  const safeResolvedLimit = Math.max(
    1,
    Math.min(200, params.resolvedLimit ?? 100),
  );

  const rawRows =
    params.status === "open"
      ? await queryComments("open", MAX_OPEN_COMMENTS_PER_PROJECT)
      : params.status === "resolved"
        ? await queryComments("resolved", safeResolvedLimit)
        : await Promise.all([
            queryComments("open", MAX_OPEN_COMMENTS_PER_PROJECT),
            queryComments("resolved", safeResolvedLimit),
          ]).then(([openRows, resolvedRows]) => [...openRows, ...resolvedRows]);

  if (rawRows.length === 0) {
    return [];
  }

  const commentIds = rawRows.map((r) => r.id);
  const rawRowIdSet = new Set(commentIds);
  const batchIds = Array.from(
    new Set(
      rawRows
        .map((r) => r.batchId)
        .filter((bid): bid is string => typeof bid === "string" && bid.length > 0),
    ),
  );
  const batchSiblings =
    batchIds.length > 0
      ? await getDb()
          .select({ id: designComments.id, batchId: designComments.batchId })
          .from(designComments)
          .where(inArray(designComments.batchId, batchIds))
      : [];

  const firstRawByBatch = new Map<string, string>();
  for (const r of rawRows) {
    if (r.batchId && !firstRawByBatch.has(r.batchId)) {
      firstRawByBatch.set(r.batchId, r.id);
    }
  }
  const batchBySiblingId = new Map<string, string>();
  for (const sib of batchSiblings) {
    if (sib.batchId) batchBySiblingId.set(sib.id, sib.batchId);
  }

  const allAttachmentCommentIds = Array.from(
    new Set([...commentIds, ...batchSiblings.map((s) => s.id)]),
  );
  const attRows = await getDb()
    .select({
      id: designCommentAttachments.id,
      commentId: designCommentAttachments.commentId,
      filename: designCommentAttachments.filename,
      mimeType: designCommentAttachments.mimeType,
      kind: designCommentAttachments.kind,
      sizeBytes: designCommentAttachments.sizeBytes,
      createdAt: designCommentAttachments.createdAt,
      hasBinaryBlob: sql<boolean>`${designCommentAttachments.dataBase64} IS NOT NULL`,
    })
    .from(designCommentAttachments)
    .where(inArray(designCommentAttachments.commentId, allAttachmentCommentIds))
    .orderBy(asc(designCommentAttachments.createdAt));

  const attMap = new Map<string, DesignCommentAttachmentMeta[]>();
  for (const att of attRows) {
    const siblingBatchId = batchBySiblingId.get(att.commentId);
    const targetCommentId =
      !rawRowIdSet.has(att.commentId) && siblingBatchId
        ? (firstRawByBatch.get(siblingBatchId) ?? att.commentId)
        : att.commentId;
    const list = attMap.get(targetCommentId) ?? [];
    list.push(mapAttachmentRowToMeta(att));
    attMap.set(targetCommentId, list);
  }

  return rawRows.map((r) => ({
    ...r,
    attachments: attMap.get(r.id) ?? [],
  }));
}

export async function listDesignCommentAttachmentsByCommentIds(
  commentIds: readonly string[],
): Promise<DesignCommentAttachmentRecord[]> {
  if (commentIds.length === 0) return [];
  const rows = await getDb()
    .select({
      id: designCommentAttachments.id,
      commentId: designCommentAttachments.commentId,
      projectId: designCommentAttachments.projectId,
      filename: designCommentAttachments.filename,
      mimeType: designCommentAttachments.mimeType,
      kind: designCommentAttachments.kind,
      sizeBytes: designCommentAttachments.sizeBytes,
      dataBase64: designCommentAttachments.dataBase64,
      textContent: designCommentAttachments.textContent,
      createdAt: designCommentAttachments.createdAt,
    })
    .from(designCommentAttachments)
    .where(inArray(designCommentAttachments.commentId, [...commentIds]))
    .orderBy(asc(designCommentAttachments.createdAt));

  return rows.map(mapAttachmentRowToRecord);
}

export async function getDesignCommentAttachmentById(params: {
  userId: string;
  projectId: string;
  attachmentId: string;
}): Promise<DesignCommentAttachmentRecord | null> {
  const [row] = await getDb()
    .select({
      id: designCommentAttachments.id,
      commentId: designCommentAttachments.commentId,
      projectId: designCommentAttachments.projectId,
      filename: designCommentAttachments.filename,
      mimeType: designCommentAttachments.mimeType,
      kind: designCommentAttachments.kind,
      sizeBytes: designCommentAttachments.sizeBytes,
      dataBase64: designCommentAttachments.dataBase64,
      textContent: designCommentAttachments.textContent,
      createdAt: designCommentAttachments.createdAt,
    })
    .from(designCommentAttachments)
    .innerJoin(projects, eq(designCommentAttachments.projectId, projects.id))
    .where(
      and(
        eq(designCommentAttachments.id, params.attachmentId),
        eq(designCommentAttachments.projectId, params.projectId),
        eq(projects.userId, params.userId),
      ),
    )
    .limit(1);

  return row ? mapAttachmentRowToRecord(row) : null;
}

export interface DesignCommentTargetInsertInput {
  vkId: string;
  tag: string;
  textSnippet: string;
  rect: DesignCommentRect;
}

export async function createDesignCommentsBatchTx(params: {
  userId: string;
  projectId: string;
  pageKey: string;
  targets: readonly DesignCommentTargetInsertInput[];
  text: string;
  attachments?: ReadonlyArray<CommentAttachmentInsertInput>;
}) {
  if ((params.attachments?.length ?? 0) > MAX_COMMENT_ATTACHMENTS) {
    return {
      ok: false as const,
      code: "VALIDATION_FAILED" as const,
      message: `Maksimal ${MAX_COMMENT_ATTACHMENTS} file lampiran per instruksi.`,
    };
  }

  const dedupedTargets: DesignCommentTargetInsertInput[] = [];
  const seenVkIds = new Set<string>();
  for (const target of params.targets) {
    if (seenVkIds.has(target.vkId)) continue;
    seenVkIds.add(target.vkId);
    dedupedTargets.push(target);
  }

  if (dedupedTargets.length === 0 || dedupedTargets.length > 10) {
    return {
      ok: false as const,
      code: "VALIDATION_FAILED" as const,
      message: "Jumlah area target harus antara 1 hingga 10.",
    };
  }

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
    if (!design) {
      return {
        ok: false as const,
        code: "NOT_FOUND" as const,
        message: "Desain untuk project ini belum dimulai.",
      };
    }
    if (design.status === "planning" || design.status === "plan_ready") {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message:
          "Komentar revisi baru dapat ditambahkan setelah rencana halaman disetujui (status building atau done).",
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
    if (!page) return { ok: false as const, code: "NOT_FOUND" as const, message: "Halaman desain tidak ditemukan." };

    if (page.status === "planned" || (page.html !== undefined && !page.html)) {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message:
          "Halaman masih berstatus planned dan belum memiliki HTML, sehingga belum dapat diberi komentar.",
      };
    }

    const [openCountRow] = await tx
      .select({ total: count() })
      .from(designComments)
      .where(
        and(
          eq(designComments.pageId, page.id),
          eq(designComments.status, "open"),
        ),
      );
    const existingOpen = Number(openCountRow?.total ?? 0);
    if (existingOpen + dedupedTargets.length > MAX_OPEN_COMMENTS_PER_PAGE) {
      const remainingSlots = Math.max(0, MAX_OPEN_COMMENTS_PER_PAGE - existingOpen);
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message: `Maksimal ${MAX_OPEN_COMMENTS_PER_PAGE} komentar terbuka per halaman (tersisa ${remainingSlots} slot).`,
      };
    }

    if (params.attachments && params.attachments.length > 0) {
      const [quotaRow] = await tx
        .select({
          totalCount: count(),
          totalBytes: sql<number>`coalesce(sum(${designCommentAttachments.sizeBytes}), 0)`,
        })
        .from(designCommentAttachments)
        .where(
          and(
            eq(designCommentAttachments.projectId, params.projectId),
            or(
              eq(designCommentAttachments.kind, "text"),
              isNotNull(designCommentAttachments.dataBase64),
            ),
          ),
        );

      const currentCount = Number(quotaRow?.totalCount ?? 0);
      const currentBytes = Number(quotaRow?.totalBytes ?? 0);
      const incomingBytes = params.attachments.reduce(
        (sumBytes, att) => sumBytes + att.sizeBytes,
        0,
      );

      if (
        currentCount + params.attachments.length >
        MAX_COMMENT_ATTACHMENTS_PER_PROJECT
      ) {
        return {
          ok: false as const,
          code: "CONFLICT" as const,
          message: `Kuota total lampiran komentar proyek maksimal ${MAX_COMMENT_ATTACHMENTS_PER_PROJECT} file.`,
        };
      }

      if (currentBytes + incomingBytes > MAX_COMMENT_ATTACHMENTS_PROJECT_BYTES) {
        return {
          ok: false as const,
          code: "CONFLICT" as const,
          message:
            "Total ukuran lampiran komentar proyek melebihi batas maksimal 30 MB.",
        };
      }
    }

    const now = new Date();
    if (design.status === "done") {
      await tx
        .update(designProjects)
        .set({ status: "building", updatedAt: now })
        .where(eq(designProjects.id, design.id));
      await recordEventInTx(tx, params.projectId, "design.status_changed", {
        status: "building",
        source: "comment",
      });
    }

    const fromVersion = Math.max(1, page.version);
    const batchId = dedupedTargets.length > 1 ? randomUUID() : null;
    const createdRows = await tx
      .insert(designComments)
      .values(
        dedupedTargets.map((target) => ({
          pageId: page.id,
          batchId,
          vkId: target.vkId,
          tag: target.tag,
          textSnippet: target.textSnippet.slice(0, 80),
          rect: target.rect,
          fromVersion,
          text: params.text,
          status: "open" as const,
        })),
      )
      .returning();

    const primaryComment = createdRows[0]!;
    const savedAttachments: DesignCommentAttachmentMeta[] = [];
    if (params.attachments && params.attachments.length > 0) {
      for (const att of params.attachments) {
        const [attRow] = await tx
          .insert(designCommentAttachments)
          .values({
            commentId: primaryComment.id,
            projectId: params.projectId,
            filename: att.filename,
            mimeType: att.mimeType,
            kind: att.kind,
            sizeBytes: att.sizeBytes,
            dataBase64: att.dataBase64,
            textContent: att.textContent,
          })
          .returning({
            id: designCommentAttachments.id,
            filename: designCommentAttachments.filename,
            mimeType: designCommentAttachments.mimeType,
            kind: designCommentAttachments.kind,
            sizeBytes: designCommentAttachments.sizeBytes,
            createdAt: designCommentAttachments.createdAt,
          });
        if (attRow) {
          savedAttachments.push(mapAttachmentRowToMeta(attRow));
        }
      }
    }

    await tx
      .update(designPages)
      .set({ status: "revising", claimedAt: null, updatedAt: now })
      .where(eq(designPages.id, page.id));

    await recordEventInTx(tx, params.projectId, "design.comment_added", {
      pageKey: page.key,
      commentId: primaryComment.id,
      commentIds: createdRows.map((c) => c.id),
      targetCount: createdRows.length,
      attachmentCount: savedAttachments.length,
    });

    return {
      ok: true as const,
      comments: createdRows.map((row, idx) => ({
        ...row,
        attachments: idx === 0 ? savedAttachments : [],
      })),
    };
  });
}

export async function createDesignCommentTx(params: {
  userId: string;
  projectId: string;
  pageKey: string;
  vkId: string;
  tag: string;
  textSnippet: string;
  rect: DesignCommentRect;
  text: string;
  attachments?: ReadonlyArray<CommentAttachmentInsertInput>;
}) {
  const result = await createDesignCommentsBatchTx({
    userId: params.userId,
    projectId: params.projectId,
    pageKey: params.pageKey,
    targets: [
      {
        vkId: params.vkId,
        tag: params.tag,
        textSnippet: params.textSnippet,
        rect: params.rect,
      },
    ],
    text: params.text,
    attachments: params.attachments,
  });

  if (!result.ok) return result;
  return {
    ok: true as const,
    comment: result.comments[0]!,
  };
}

export async function resolveOrUpdateDesignCommentTx(params: {
  userId: string;
  projectId: string;
  commentId: string;
  status: DesignCommentStatus;
  note?: string;
  allowedStatuses?: readonly DesignProjectStatus[];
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
    if (!project) return null;

    const [design] = await awaitForUpdate(
      tx
        .select({ id: designProjects.id, status: designProjects.status })
        .from(designProjects)
        .where(eq(designProjects.projectId, params.projectId))
        .limit(1),
    );
    if (!design) return null;

    const [row] = await awaitForUpdate(
      tx
        .select({
          commentId: designComments.id,
          commentStatus: designComments.status,
          resolutionNote: designComments.resolutionNote,
          pageId: designComments.pageId,
          pageKey: designPages.key,
          pageStatus: designPages.status,
        })
        .from(designComments)
        .innerJoin(designPages, eq(designComments.pageId, designPages.id))
        .innerJoin(projects, eq(designPages.projectId, projects.id))
        .where(
          and(
            eq(designComments.id, params.commentId),
            eq(projects.id, params.projectId),
            eq(projects.userId, params.userId),
          ),
        )
        .limit(1),
    );
    if (!row) return null;

    const [page] = await awaitForUpdate(
      tx
        .select({ id: designPages.id, status: designPages.status })
        .from(designPages)
        .where(eq(designPages.id, row.pageId))
        .limit(1),
    );
    if (!page) return null;

    if (
      params.allowedStatuses &&
      !params.allowedStatuses.includes(design.status)
    ) {
      return {
        error: "CONFLICT" as const,
        message: `Komentar revisi tidak dapat diubah saat status desain "${design.status}".`,
      };
    }

    if (design.status === "planning" || design.status === "plan_ready") {
      return {
        error: "CONFLICT" as const,
        message:
          "Komentar revisi hanya dapat diubah setelah rencana halaman disetujui (status building atau done).",
      };
    }

    if (page.status === "planned") {
      return {
        error: "CONFLICT" as const,
        message:
          "Halaman masih berstatus planned dan belum memiliki HTML.",
      };
    }

    if (
      params.status === "open" &&
      row.commentStatus &&
      row.commentStatus !== "open"
    ) {
      const [currentOpen] = await tx
        .select({ total: count() })
        .from(designComments)
        .where(
          and(
            eq(designComments.pageId, row.pageId),
            eq(designComments.status, "open"),
          ),
        );
      if (Number(currentOpen?.total ?? 0) >= MAX_OPEN_COMMENTS_PER_PAGE) {
        return {
          error: "CONFLICT" as const,
          message: `Maksimal ${MAX_OPEN_COMMENTS_PER_PAGE} komentar terbuka per halaman.`,
        };
      }
    }

    const now = new Date();
    if (params.status === "open" && design && design.status === "done") {
      await tx
        .update(designProjects)
        .set({ status: "building", updatedAt: now })
        .where(eq(designProjects.id, design.id));
      await recordEventInTx(tx, params.projectId, "design.status_changed", {
        status: "building",
        source: "comment",
      });
    }

    const [updated] = await tx
      .update(designComments)
      .set({
        status: params.status,
        resolutionNote:
          params.note !== undefined
            ? params.note
            : (row.resolutionNote ?? null),
        resolvedAt: params.status === "resolved" ? now : null,
      })
      .where(eq(designComments.id, row.commentId))
      .returning();

    if (!updated) return null;

    const [remainingOpen] = await tx
      .select({ total: count() })
      .from(designComments)
      .where(
        and(
          eq(designComments.pageId, row.pageId),
          eq(designComments.status, "open"),
        ),
      );

    const openCount = Number(remainingOpen?.total ?? 0);
    const wasOpenComment = row.commentStatus !== "resolved";
    const nextPageStatus =
      params.status === "open" || openCount > 0
        ? "revising"
        : page.status === "revising" && wasOpenComment
          ? "drafted"
          : page.status;

    if (nextPageStatus !== page.status || params.status === "open") {
      await tx
        .update(designPages)
        .set({
          status: nextPageStatus,
          ...(params.status === "open" || nextPageStatus === "drafted"
            ? { claimedAt: null }
            : {}),
          updatedAt: now,
        })
        .where(eq(designPages.id, row.pageId));
    }

    await recordEventInTx(
      tx,
      params.projectId,
      params.status === "resolved"
        ? "design.comment_resolved"
        : "design.comment_added",
      {
        pageKey: row.pageKey,
        commentId: row.commentId,
        status: params.status,
      },
    );

    return { comment: updated, pageStatus: nextPageStatus };
  });
}

export async function deleteDesignCommentTx(params: {
  userId: string;
  projectId: string;
  commentId: string;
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
    if (!project) return null;

    const [design] = await awaitForUpdate(
      tx
        .select({ id: designProjects.id, status: designProjects.status })
        .from(designProjects)
        .where(eq(designProjects.projectId, params.projectId))
        .limit(1),
    );
    if (!design) return null;
    if (design.status === "planning" || design.status === "plan_ready") {
      return {
        error: "CONFLICT" as const,
        message:
          "Komentar revisi hanya dapat dihapus setelah rencana halaman disetujui (status building atau done).",
      };
    }

    const [row] = await awaitForUpdate(
      tx
        .select({
          commentId: designComments.id,
          commentStatus: designComments.status,
          pageId: designComments.pageId,
          batchId: designComments.batchId,
        })
        .from(designComments)
        .innerJoin(designPages, eq(designComments.pageId, designPages.id))
        .innerJoin(projects, eq(designPages.projectId, projects.id))
        .where(
          and(
            eq(designComments.id, params.commentId),
            eq(projects.id, params.projectId),
            eq(projects.userId, params.userId),
          ),
        )
        .limit(1),
    );
    if (!row) return null;

    if (row.batchId) {
      const siblings = await tx
        .select({
          id: designComments.id,
          status: designComments.status,
        })
        .from(designComments)
        .where(
          and(
            eq(designComments.pageId, row.pageId),
            eq(designComments.batchId, row.batchId),
            ne(designComments.id, row.commentId),
          ),
        )
        .orderBy(asc(designComments.createdAt));
      const nextOwner =
        siblings.find((s) => s.status === "open") ?? siblings[0] ?? null;
      if (nextOwner) {
        await tx
          .update(designCommentAttachments)
          .set({ commentId: nextOwner.id })
          .where(eq(designCommentAttachments.commentId, row.commentId));
      }
    }

    const [page] = await awaitForUpdate(
      tx
        .select({ id: designPages.id, status: designPages.status })
        .from(designPages)
        .where(eq(designPages.id, row.pageId))
        .limit(1),
    );

    const [deleted] = await tx
      .delete(designComments)
      .where(eq(designComments.id, row.commentId))
      .returning({
        id: designComments.id,
        status: designComments.status,
      });

    if (!deleted) return null;

    await deleteDesignCommentEventsInTx(tx, params.projectId, row.commentId);

    const [remainingOpen] = await tx
      .select({ total: count() })
      .from(designComments)
      .where(
        and(
          eq(designComments.pageId, row.pageId),
          eq(designComments.status, "open"),
        ),
      );

    if (
      deleted.status !== "resolved" &&
      Number(remainingOpen?.total ?? 0) === 0 &&
      page?.status === "revising"
    ) {
      await tx
        .update(designPages)
        .set({ status: "drafted", claimedAt: null, updatedAt: new Date() })
        .where(eq(designPages.id, row.pageId));
    }

    await recordEventInTx(tx, params.projectId, "design.comment_deleted", {});

    return { deleted: true };
  });
}

