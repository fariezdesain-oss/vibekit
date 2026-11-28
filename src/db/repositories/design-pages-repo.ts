import { and, asc, desc, eq, inArray, lt, sql } from "drizzle-orm";
import {
  validateAdditionalDesignPagesBatch,
  validateDesignPlan,
} from "@/core/design-plan-validator";
import {
  diffRemovedDesignPageKeys,
  resolveDesignPagePlatform,
} from "@/core/design-state";
import {
  pickNextDesignWork,
  STALE_DESIGN_CLAIM_MS,
} from "@/core/design-work-picker";
import { getDb, withTransaction } from "@/db/client";
import { awaitForUpdate, isPgUniqueViolation } from "@/db/tx-helpers";
import {
  deleteDesignEventsInTx,
  recordEventInTx,
} from "@/db/repositories/events-repo";
import {
  designCommentAttachments,
  designComments,
  designPages,
  designPageVersions,
  designProjects,
  features,
  projects,
  tasks,
} from "@/db/schema";
import { lintDesignPage } from "@/design/lint";
import { pickReadableContrast } from "@/design/contrast";
import { sanitizeDesignCss, sanitizeDesignHtml } from "@/design/sanitize";
import type {
  DesignCustomPalette,
  DesignCustomTypography,
  DesignPageState,
  DesignPlanPageInput,
} from "@/lib/schemas/design";

export const MAX_PAGE_VERSIONS = 5;

export async function saveDesignPlanTx(params: {
  userId: string;
  projectId: string;
  pages: DesignPlanPageInput[];
  source: "mcp" | "user";
  customPalette?: DesignCustomPalette | null;
  typography?: DesignCustomTypography | null;
  sharedCss?: string | null;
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
      return { ok: false as const, code: "NOT_FOUND" as const, errors: ["Project tidak ditemukan."] };
    }

    const [design] = await awaitForUpdate(
      tx
        .select()
        .from(designProjects)
        .where(eq(designProjects.projectId, params.projectId))
        .limit(1),
    );
    if (!design) {
      return { ok: false as const, code: "DESIGN_NOT_READY" as const, errors: ["Desain belum dimulai."] };
    }

    const existingPages = await tx
      .select({ key: designPages.key, status: designPages.status })
      .from(designPages)
      .where(eq(designPages.projectId, params.projectId));

    if (
      (design.status !== "planning" && design.status !== "plan_ready") ||
      existingPages.some((p) => p.status !== "planned")
    ) {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        errors: [
          "Rencana terkunci dan tidak bisa ditimpa karena pembuatan halaman sudah berjalan atau ada halaman yang telah dibuat.",
        ],
      };
    }

    const removedPageKeys = diffRemovedDesignPageKeys(
      existingPages.map((p) => p.key),
      params.pages.map((p) => p.key),
    );

    const featureRows = await tx
      .select({
        key: features.key,
        phase: features.phase,
        parentId: features.parentId,
      })
      .from(features)
      .where(eq(features.projectId, params.projectId));

    const parentFeatures = featureRows.filter((f) => f.parentId === null);
    const validFeatureKeys = new Set(parentFeatures.map((f) => f.key));
    const phase1FeatureKeys = parentFeatures
      .filter((f) => f.phase === 1)
      .map((f) => f.key);

    const validation = validateDesignPlan(params.pages, {
      platform: design.platform,
      validFeatureKeys,
      phase1FeatureKeys,
    });
    if (!validation.valid) {
      return {
        ok: false as const,
        code: "VALIDATION_FAILED" as const,
        errors: validation.errors,
      };
    }

    if (params.customPalette?.primary) {
      const contrast = pickReadableContrast(params.customPalette.primary);
      if (!contrast.ok) {
        return {
          ok: false as const,
          code: "VALIDATION_FAILED" as const,
          errors: [contrast.message],
        };
      }
    }

    await tx
      .delete(designPages)
      .where(eq(designPages.projectId, params.projectId));

    if (removedPageKeys.length > 0) {
      await tx
        .update(tasks)
        .set({
          designPageKey: null,
          designVersion: null,
          designStale: false,
        })
        .where(
          and(
            eq(tasks.projectId, params.projectId),
            inArray(tasks.designPageKey, removedPageKeys),
          ),
        );
      await deleteDesignEventsInTx(tx, params.projectId, removedPageKeys);
    }

    let inserted;
    try {
      inserted = await tx
        .insert(designPages)
        .values(
          params.pages.map((p, idx) => ({
            projectId: params.projectId,
            key: p.key,
            title: p.title,
            purpose: p.purpose,
            route: p.route,
            platform: resolveDesignPagePlatform(p.platform, design.platform),
            featureKeys: p.feature_keys,
            sections: p.sections,
            states: p.states ?? [],
            notes: p.notes ?? null,
            position: idx,
            status: "planned" as const,
          })),
        )
        .returning();
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        return {
          ok: false as const,
          code: "CONFLICT" as const,
          errors: ["Terjadi konflik penyimpanan rencana desain. Coba lagi."],
        };
      }
      throw err;
    }

    const now = new Date();
    const nextStatus =
      design.status === "planning" || design.status === "plan_ready"
        ? "plan_ready"
        : design.status;

    let nextTokensOverride = design.tokensOverride;
    let shouldUpdateTokensOverride = false;
    if (
      removedPageKeys.length > 0 &&
      design.tokensOverride?.pageBackgroundPatterns
    ) {
      const removedSet = new Set(removedPageKeys);
      const nextPagePatterns: Record<
        string,
        NonNullable<typeof design.tokensOverride.pageBackgroundPatterns>[string]
      > = {};
      let removedAny = false;
      for (const [key, entry] of Object.entries(
        design.tokensOverride.pageBackgroundPatterns,
      )) {
        if (removedSet.has(key)) {
          removedAny = true;
        } else {
          nextPagePatterns[key] = entry;
        }
      }
      if (removedAny) {
        shouldUpdateTokensOverride = true;
        if (Object.keys(nextPagePatterns).length > 0) {
          nextTokensOverride = {
            ...design.tokensOverride,
            pageBackgroundPatterns: nextPagePatterns,
          };
        } else {
          const restOverride = { ...design.tokensOverride };
          delete restOverride.pageBackgroundPatterns;
          nextTokensOverride =
            Object.keys(restOverride).length > 0 ? restOverride : null;
        }
      }
    }

    let customPaletteSaved = false;
    if (params.customPalette && design.foundationSlug === null) {
      customPaletteSaved = true;
      shouldUpdateTokensOverride = true;
      nextTokensOverride = {
        ...(nextTokensOverride ?? {}),
        customPalette: params.customPalette,
        ...(params.customPalette.mode
          ? { colorMode: params.customPalette.mode }
          : {}),
      };
    }

    let typographySaved = false;
    if (params.typography) {
      typographySaved = true;
      shouldUpdateTokensOverride = true;
      nextTokensOverride = {
        ...(nextTokensOverride ?? {}),
        typography: params.typography,
      };
    }

    let sharedCssSaved = false;
    if (params.sharedCss !== undefined) {
      const rawShared = params.sharedCss ?? "";
      const cleanShared = rawShared.trim()
        ? sanitizeDesignCss(rawShared)
        : { css: "", sanitized: [] };
      if (cleanShared.css.length > 0) {
        sharedCssSaved = true;
        shouldUpdateTokensOverride = true;
        nextTokensOverride = {
          ...(nextTokensOverride ?? {}),
          sharedCss: cleanShared.css,
        };
      } else if (nextTokensOverride?.sharedCss !== undefined) {
        shouldUpdateTokensOverride = true;
        const restOverride = { ...nextTokensOverride };
        delete restOverride.sharedCss;
        nextTokensOverride =
          Object.keys(restOverride).length > 0 ? restOverride : null;
      }
    }

    await tx
      .update(designProjects)
      .set({
        status: nextStatus,
        ...(shouldUpdateTokensOverride
          ? { tokensOverride: nextTokensOverride }
          : {}),
        updatedAt: now,
      })
      .where(eq(designProjects.id, design.id));

    await recordEventInTx(tx, params.projectId, "design.plan_saved", {
      pageCount: inserted.length,
      source: params.source,
      ...(customPaletteSaved ? { customPaletteSaved: true } : {}),
      ...(typographySaved ? { typographySaved: true } : {}),
      ...(sharedCssSaved ? { sharedCssSaved: true } : {}),
    });

    return {
      ok: true as const,
      pages: inserted,
      status: nextStatus,
      customPaletteSaved,
      typographySaved,
      sharedCssSaved,
    };
  });
}

export async function addDesignPagesTx(params: {
  userId: string;
  projectId: string;
  pages: DesignPlanPageInput[];
  source: "mcp" | "user";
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
        errors: ["Project tidak ditemukan."],
      };
    }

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
        code: "DESIGN_NOT_READY" as const,
        errors: ["Desain belum dimulai."],
      };
    }

    if (design.status !== "building" && design.status !== "plan_ready") {
      return {
        ok: false as const,
        code: "FORBIDDEN_STAGE" as const,
        errors: [
          `Halaman tambahan hanya bisa ditambahkan saat status "plan_ready" atau "building" (saat ini: "${design.status}").`,
        ],
      };
    }

    const existingPages = await tx
      .select({
        key: designPages.key,
        platform: designPages.platform,
        position: designPages.position,
      })
      .from(designPages)
      .where(eq(designPages.projectId, params.projectId));

    const featureRows = await tx
      .select({ key: features.key, parentId: features.parentId })
      .from(features)
      .where(eq(features.projectId, params.projectId));
    const validFeatureKeys = new Set(
      featureRows.filter((f) => f.parentId === null).map((f) => f.key),
    );

    const validation = validateAdditionalDesignPagesBatch(params.pages, {
      platform: design.platform,
      existingPages,
      validFeatureKeys,
    });
    if (!validation.valid) {
      return {
        ok: false as const,
        code: "VALIDATION_FAILED" as const,
        errors: validation.errors,
      };
    }

    const basePosition =
      existingPages.reduce((max, p) => Math.max(max, p.position), -1) + 1;

    let inserted;
    try {
      inserted = await tx
        .insert(designPages)
        .values(
          params.pages.map((page, idx) => ({
            projectId: params.projectId,
            key: page.key,
            title: page.title,
            purpose: page.purpose,
            route: page.route,
            platform: resolveDesignPagePlatform(page.platform, design.platform),
            featureKeys: page.feature_keys,
            sections: page.sections,
            states: page.states ?? [],
            notes: page.notes ?? null,
            position: basePosition + idx,
            status: "planned" as const,
          })),
        )
        .returning();
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        return {
          ok: false as const,
          code: "CONFLICT" as const,
          errors: ["Salah satu key halaman sudah digunakan pada proyek ini."],
        };
      }
      throw err;
    }

    if (inserted.length === 1) {
      const single = inserted[0]!;
      await recordEventInTx(tx, params.projectId, "design.page_added", {
        pageKey: single.key,
        title: single.title,
        route: single.route,
        source: params.source,
      });
    } else {
      await recordEventInTx(tx, params.projectId, "design.pages_added", {
        pageKeys: inserted.map((p) => p.key),
        count: inserted.length,
        source: params.source,
      });
    }

    return {
      ok: true as const,
      pages: inserted,
      totalPages: existingPages.length + inserted.length,
      designStatus: design.status,
    };
  });
}

export async function addDesignPageTx(params: {
  userId: string;
  projectId: string;
  page: DesignPlanPageInput;
  source: "mcp" | "user";
}) {
  const res = await addDesignPagesTx({
    userId: params.userId,
    projectId: params.projectId,
    pages: [params.page],
    source: params.source,
  });
  if (!res.ok) return res;
  return {
    ok: true as const,
    page: res.pages[0]!,
    designStatus: res.designStatus,
  };
}

export async function approveOrRejectPlanTx(params: {
  userId: string;
  projectId: string;
  action: "approve" | "reject";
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
        .select()
        .from(designProjects)
        .where(eq(designProjects.projectId, params.projectId))
        .limit(1),
    );
    if (!design) {
      return {
        ok: false as const,
        code: "NOT_FOUND" as const,
        message: "Desain tidak ditemukan.",
      };
    }

    if (design.status !== "plan_ready") {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message: `Rencana desain hanya bisa disetujui atau ditolak saat status "plan_ready" (saat ini: "${design.status}").`,
      };
    }

    if (params.action === "approve") {
      const pages = await tx
        .select({ id: designPages.id })
        .from(designPages)
        .where(eq(designPages.projectId, params.projectId));
      if (pages.length === 0) {
        return {
          ok: false as const,
          code: "CONFLICT" as const,
          message: "Rencana desain belum memiliki halaman untuk disetujui.",
        };
      }
    }

    const now = new Date();
    const nextStatus = params.action === "approve" ? "building" : "planning";
    const [updated] = await tx
      .update(designProjects)
      .set({
        status: nextStatus,
        planApprovedAt: params.action === "approve" ? now : null,
        updatedAt: now,
      })
      .where(eq(designProjects.id, design.id))
      .returning();

    await recordEventInTx(
      tx,
      params.projectId,
      params.action === "approve" ? "design.plan_approved" : "design.status_changed",
      { status: nextStatus },
    );

    return { ok: true as const, design: updated };
  });
}

export async function saveDesignPageTx(params: {
  userId: string;
  projectId: string;
  pageKey: string;
  rawHtml: string;
  summary: string;
}) {
  return withTransaction(async (tx) => {
    const [project] = await awaitForUpdate(
      tx
        .select({ id: projects.id, title: projects.title })
        .from(projects)
        .where(
          and(eq(projects.id, params.projectId), eq(projects.userId, params.userId)),
        )
        .limit(1),
    );
    if (!project) return { ok: false as const, code: "NOT_FOUND" as const };

    const [design] = await awaitForUpdate(
      tx
        .select()
        .from(designProjects)
        .where(eq(designProjects.projectId, params.projectId))
        .limit(1),
    );
    if (!design) {
      return { ok: false as const, code: "DESIGN_NOT_READY" as const };
    }
    if (design.status !== "building") {
      return {
        ok: false as const,
        code: "FORBIDDEN_STAGE" as const,
        message: `Halaman hanya dapat disimpan saat status desain "building" (saat ini: "${design.status}").`,
      };
    }

    const lockedPage = await tx.execute<{
      id: string;
      key: string;
      status: string;
      version: number;
      states: DesignPageState[];
      platform: string | null;
    }>(sql`
      SELECT id, key, status, version, states, platform
      FROM design_pages
      WHERE project_id = ${params.projectId} AND key = ${params.pageKey}
      LIMIT 1
      FOR UPDATE
    `);
    const page = lockedPage.rows[0];
    if (!page) return { ok: false as const, code: "NOT_FOUND" as const };
    if (page.status === "approved") {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message:
          'Halaman desain sudah berstatus "approved" sehingga tidak dapat ditimpa langsung. Minta revisi terlebih dahulu jika perlu memperbarui halaman.',
      };
    }

    const effectivePagePlatform = resolveDesignPagePlatform(
      page.platform === "web" || page.platform === "mobile"
        ? page.platform
        : null,
      design.platform,
    );
    const clean = sanitizeDesignHtml(params.rawHtml);
    const lint = lintDesignPage({
      html: clean.html,
      cssText: clean.cssText,
      sharedCss: design.tokensOverride?.sharedCss ?? null,
      visibleText: clean.visibleText,
      plannedStates: page.states,
      platform: effectivePagePlatform,
      uiStyle: design.uiStyle,
      radiusPreset: design.tokensOverride?.radiusPreset,
      sanitized: clean.sanitized,
    });

    if (lint.errors.length > 0) {
      return {
        ok: false as const,
        code: "VALIDATION_FAILED" as const,
        lint,
        sanitized: clean.sanitized,
      };
    }

    const nextVersion = page.version + 1;
    const openComments = await tx
      .select({ id: designComments.id })
      .from(designComments)
      .where(
        and(
          eq(designComments.pageId, page.id),
          eq(designComments.status, "open"),
        ),
      );

    const nextPageStatus = openComments.length > 0 ? "revising" : "drafted";
    const now = new Date();

    await tx.insert(designPageVersions).values({
      pageId: page.id,
      version: nextVersion,
      html: clean.html,
      summary: params.summary,
      lint,
    });

    // Keep max MAX_PAGE_VERSIONS versions
    const oldVersions = await tx
      .select({ id: designPageVersions.id })
      .from(designPageVersions)
      .where(eq(designPageVersions.pageId, page.id))
      .orderBy(desc(designPageVersions.version))
      .offset(MAX_PAGE_VERSIONS);
    if (oldVersions.length > 0) {
      await tx
        .delete(designPageVersions)
        .where(
          inArray(
            designPageVersions.id,
            oldVersions.map((v) => v.id),
          ),
        );
    }

    const [updatedPage] = await tx
      .update(designPages)
      .set({
        html: clean.html,
        version: nextVersion,
        lint,
        status: nextPageStatus,
        // Keep active worker claim while open comments remain until resolve_design_comment completes.
        ...(nextPageStatus === "revising" ? {} : { claimedAt: null }),
        updatedAt: now,
      })
      .where(eq(designPages.id, page.id))
      .returning();

    await recordEventInTx(tx, params.projectId, "design.page_saved", {
      pageKey: page.key,
      version: nextVersion,
      status: nextPageStatus,
    });

    // §13.2: mark linked in_progress/done tasks with older designVersion as design_stale = true
    const staleTasks = await tx
      .update(tasks)
      .set({ designStale: true })
      .where(
        and(
          eq(tasks.projectId, params.projectId),
          eq(tasks.designPageKey, page.key),
          inArray(tasks.status, ["in_progress", "done"]),
          lt(tasks.designVersion, nextVersion),
        ),
      )
      .returning({ key: tasks.key });

    if (staleTasks.length > 0) {
      await recordEventInTx(tx, params.projectId, "task.design_changed", {
        pageKey: page.key,
        version: nextVersion,
        taskKeys: staleTasks.map((t) => t.key),
      });
    }

    return {
      ok: true as const,
      page: updatedPage,
      version: nextVersion,
      lint,
      sanitized: clean.sanitized,
    };
  });
}

export async function getDesignPageWithVersions(
  userId: string,
  projectId: string,
  pageKey: string,
  version?: number,
) {
  const [project] = await getDb()
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .limit(1);
  if (!project) return null;

  const [page] = await getDb()
    .select()
    .from(designPages)
    .where(
      and(eq(designPages.projectId, projectId), eq(designPages.key, pageKey)),
    )
    .limit(1);
  if (!page) return null;

  const [versions, openCountRows] = await Promise.all([
    getDb()
      .select()
      .from(designPageVersions)
      .where(eq(designPageVersions.pageId, page.id))
      .orderBy(desc(designPageVersions.version)),
    getDb()
      .select({ total: sql<number>`count(*)::int` })
      .from(designComments)
      .where(
        and(
          eq(designComments.pageId, page.id),
          eq(designComments.status, "open"),
        ),
      ),
  ]);
  const openComments = Number(openCountRows[0]?.total ?? 0);

  const targetVersion =
    version !== undefined
      ? versions.find((v) => v.version === version)
      : versions[0];

  const isActivePageSnapshot =
    page.version > 0 &&
    page.html !== null &&
    (version === undefined || version === page.version);

  if (isActivePageSnapshot && (!targetVersion || targetVersion.version <= page.version)) {
    return {
      page,
      html: targetVersion?.version === page.version ? targetVersion.html : page.html ?? "",
      version: page.version,
      lint: targetVersion?.version === page.version ? targetVersion.lint : page.lint,
      versions,
      openComments,
    };
  }

  if (version !== undefined && !targetVersion) {
    return null;
  }

  return {
    page,
    html: targetVersion?.html ?? page.html ?? "",
    version: targetVersion?.version ?? page.version,
    lint: targetVersion?.lint ?? page.lint,
    versions,
    openComments,
  };
}

export async function claimNextDesignWorkTx(userId: string, projectId: string) {
  return withTransaction(async (tx) => {
    const [project] = await awaitForUpdate(
      tx
        .select()
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
        .limit(1),
    );
    if (!project) return { ok: false as const, code: "NOT_FOUND" as const };

    const [design] = await awaitForUpdate(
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

    const comments =
      chosen.work_type === "revise"
        ? await tx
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
      chosen.work_type === "revise"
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
        ? await tx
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
      chosen.work_type === "revise" && attachmentCommentIds.length > 0
        ? await tx
            .select()
            .from(designCommentAttachments)
            .where(inArray(designCommentAttachments.commentId, attachmentCommentIds))
            .orderBy(asc(designCommentAttachments.createdAt))
        : [];

    return {
      ok: true as const,
      project,
      work: {
        type: chosen.work_type,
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
  });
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
          .set({ status: "approved", claimedAt: null, updatedAt: new Date() })
          .where(
            and(
              eq(designPages.projectId, params.projectId),
              eq(designPages.status, "drafted"),
            ),
          );
      }
    } else if (design.status !== "done") {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message: `Desain hanya bisa dibuka ulang untuk revisi dari status "done" (saat ini: "${design.status}").`,
      };
    }

    const nextStatus = params.action === "complete" ? "done" : "building";
    const [updated] = await tx
      .update(designProjects)
      .set({ status: nextStatus, updatedAt: new Date() })
      .where(eq(designProjects.id, design.id))
      .returning();

    await recordEventInTx(tx, params.projectId, "design.status_changed", {
      status: nextStatus,
    });

    return { ok: true as const, design: updated };
  });
}

export async function saveDesignNotesTx(params: {
  userId: string;
  projectId: string;
  notesMarkdown: string;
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

    const [updated] = await tx
      .update(designProjects)
      .set({ designNotes: params.notesMarkdown, updatedAt: new Date() })
      .where(eq(designProjects.projectId, params.projectId))
      .returning();

    if (!updated) return null;

    await recordEventInTx(tx, params.projectId, "design.notes_saved", {});
    return updated;
  });
}

export async function clearDesignPageVersionsTx(params: {
  userId: string;
  projectId: string;
  pageKey: string;
  versionId?: string;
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
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    const [page] = await awaitForUpdate(
      tx
        .select({ id: designPages.id })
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
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    const condition = params.versionId
      ? and(
          eq(designPageVersions.pageId, page.id),
          eq(designPageVersions.id, params.versionId),
        )
      : eq(designPageVersions.pageId, page.id);

    const deleted = await tx
      .delete(designPageVersions)
      .where(condition)
      .returning({ id: designPageVersions.id });

    return { ok: true as const, deletedCount: deleted.length };
  });
}

