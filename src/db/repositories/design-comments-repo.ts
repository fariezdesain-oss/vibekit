import { and, asc, count, eq, sql } from "drizzle-orm";
import { getDb, withTransaction } from "@/db/client";
import { awaitForUpdate } from "@/db/tx-helpers";
import {
  deleteDesignCommentEventsInTx,
  recordEventInTx,
} from "@/db/repositories/events-repo";
import {
  designComments,
  designPages,
  designProjects,
  projects,
  type DesignCommentRect,
} from "@/db/schema";
import type { DesignCommentStatus } from "@/lib/schemas/design";

export const MAX_OPEN_COMMENTS_PER_PAGE = 50;

export async function listDesignCommentsForProject(params: {
  userId: string;
  projectId: string;
  pageKey?: string;
  status?: DesignCommentStatus;
}) {
  const [project] = await getDb()
    .select({ id: projects.id })
    .from(projects)
    .where(
      and(eq(projects.id, params.projectId), eq(projects.userId, params.userId)),
    )
    .limit(1);
  if (!project) return null;

  const conditions = [eq(designPages.projectId, params.projectId)];
  if (params.pageKey) conditions.push(eq(designPages.key, params.pageKey));
  if (params.status) conditions.push(eq(designComments.status, params.status));

  const rows = await getDb()
    .select({
      id: designComments.id,
      pageId: designComments.pageId,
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
    .where(and(...conditions))
    .orderBy(
      sql`CASE WHEN ${designComments.status} = 'open' THEN 0 ELSE 1 END ASC`,
      asc(designComments.createdAt),
    )
    .limit(100);

  return rows;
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
    if (Number(openCountRow?.total ?? 0) >= MAX_OPEN_COMMENTS_PER_PAGE) {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message: `Maksimal ${MAX_OPEN_COMMENTS_PER_PAGE} komentar terbuka per halaman.`,
      };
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

    const [created] = await tx
      .insert(designComments)
      .values({
        pageId: page.id,
        vkId: params.vkId,
        tag: params.tag,
        textSnippet: params.textSnippet.slice(0, 80),
        rect: params.rect,
        fromVersion: Math.max(1, page.version),
        text: params.text,
        status: "open",
      })
      .returning();

    await tx
      .update(designPages)
      .set({ status: "revising", claimedAt: null, updatedAt: now })
      .where(eq(designPages.id, page.id));

    await recordEventInTx(tx, params.projectId, "design.comment_added", {
      pageKey: page.key,
      commentId: created.id,
    });

    return { ok: true as const, comment: created };
  });
}

export async function resolveOrUpdateDesignCommentTx(params: {
  userId: string;
  projectId: string;
  commentId: string;
  status: DesignCommentStatus;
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
    if (!project) return null;

    const [design] = await awaitForUpdate(
      tx
        .select({ id: designProjects.id, status: designProjects.status })
        .from(designProjects)
        .where(eq(designProjects.projectId, params.projectId))
        .limit(1),
    );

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
      design &&
      (design.status === "planning" || design.status === "plan_ready")
    ) {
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

    const [row] = await awaitForUpdate(
      tx
        .select({
          commentId: designComments.id,
          commentStatus: designComments.status,
          pageId: designComments.pageId,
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

