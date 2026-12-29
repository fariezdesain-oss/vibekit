import { and, desc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { resolveDesignPagePlatform } from "@/core/design-state";
import { getDb, withTransaction } from "@/db/client";
import { recordEventInTx } from "@/db/repositories/events-repo";
import {
  designComments,
  designPages,
  designPageVersions,
  designProjects,
  projects,
  tasks,
} from "@/db/schema";
import { awaitForUpdate } from "@/db/tx-helpers";
import { resolvePageSurfaceMode } from "@/design/craft-contract";
import { lintDesignPage } from "@/design/lint";
import { validateAndCompileOpenSandboxCode } from "@/design/sandbox/open-sandbox";
import { sanitizeDesignHtml } from "@/design/sanitize";
import type { DesignPageState } from "@/lib/schemas/design";

export const MAX_PAGE_VERSIONS = 5;

function buildPageLintFingerprint(params: {
  effectivePagePlatform: "web" | "mobile";
  uiStyle: string;
  radiusPreset?: string;
  sandboxMode?: string;
  pageSurfaceModes?: unknown;
  customPalette?: unknown;
  sharedCss?: string | null;
  states: DesignPageState[];
  key: string;
  title: string;
  route: string;
  purpose: string;
}): string {
  return JSON.stringify({
    p: params.effectivePagePlatform,
    u: params.uiStyle,
    r: params.radiusPreset ?? null,
    s: params.sandboxMode ?? null,
    m: params.pageSurfaceModes ?? null,
    c: params.customPalette ?? null,
    css: params.sharedCss ?? null,
    st: params.states,
    k: params.key,
    t: params.title,
    rt: params.route,
    pp: params.purpose,
  });
}

export async function saveDesignPageTx(params: {
  userId: string;
  projectId: string;
  pageKey: string;
  rawHtml: string;
  summary: string;
  sandboxCode?: string | null;
}) {
  // Run heavy HTML/CSS AST sanitization outside the database transaction.
  const clean = sanitizeDesignHtml(params.rawHtml);
  const rawHtmlBytes = Buffer.byteLength(params.rawHtml, "utf8");
  const explicitSandboxCode =
    params.sandboxCode === undefined
      ? undefined
      : typeof params.sandboxCode === "string" &&
          params.sandboxCode.trim().length > 0
        ? params.sandboxCode
        : null;

  // Non-locking pre-read to run sandbox compilation and linting outside the lock.
  const db = getDb();
  const [preDesign] = await db
    .select()
    .from(designProjects)
    .where(eq(designProjects.projectId, params.projectId))
    .limit(1);
  const [prePage] =
    preDesign?.status === "building"
      ? await db
          .select({
            id: designPages.id,
            key: designPages.key,
            title: designPages.title,
            route: designPages.route,
            purpose: designPages.purpose,
            status: designPages.status,
            states: designPages.states,
            platform: designPages.platform,
          })
          .from(designPages)
          .where(
            and(
              eq(designPages.projectId, params.projectId),
              eq(designPages.key, params.pageKey),
            ),
          )
          .limit(1)
      : [];

  let preFingerprint: string | null = null;
  let preSandboxError: string | null = null;
  let preLint: ReturnType<typeof lintDesignPage> | null = null;

  if (preDesign?.status === "building" && prePage && prePage.status !== "approved") {
    const preOpenSandboxEnabled =
      preDesign.uiStyle === "custom" &&
      preDesign.tokensOverride?.sandboxMode === "open_sandbox";
    if (explicitSandboxCode) {
      if (!preOpenSandboxEnabled) {
        preSandboxError =
          'Parameter sandbox_code hanya dapat digunakan saat ui_style="custom" dan sandbox_mode="open_sandbox".';
      } else {
        const compiled = validateAndCompileOpenSandboxCode(explicitSandboxCode);
        if (!compiled.ok) {
          preSandboxError = compiled.message;
        }
      }
    }

    const preEffectivePlatform = resolveDesignPagePlatform(
      prePage.platform === "web" || prePage.platform === "mobile"
        ? prePage.platform
        : null,
      preDesign.platform,
    );
    preFingerprint = buildPageLintFingerprint({
      effectivePagePlatform: preEffectivePlatform,
      uiStyle: preDesign.uiStyle,
      radiusPreset: preDesign.tokensOverride?.radiusPreset,
      sandboxMode: preDesign.tokensOverride?.sandboxMode,
      pageSurfaceModes: preDesign.tokensOverride?.pageSurfaceModes,
      customPalette: preDesign.tokensOverride?.customPalette,
      sharedCss: preDesign.tokensOverride?.sharedCss ?? null,
      states: prePage.states,
      key: prePage.key,
      title: prePage.title,
      route: prePage.route,
      purpose: prePage.purpose,
    });

    if (!preSandboxError) {
      const preSurfaceMode = resolvePageSurfaceMode({
        pageKey: prePage.key,
        explicitModes: preDesign.tokensOverride?.pageSurfaceModes,
        page: {
          key: prePage.key,
          title: prePage.title,
          route: prePage.route,
          purpose: prePage.purpose,
        },
      });
      const preCustomPaletteHexes = preDesign.tokensOverride?.customPalette
        ? Object.values(preDesign.tokensOverride.customPalette).filter(
            (val): val is string => typeof val === "string" && val.startsWith("#"),
          )
        : [];
      preLint = lintDesignPage({
        html: clean.html,
        rawHtmlBytes,
        cssText: clean.cssText,
        sharedCss: preDesign.tokensOverride?.sharedCss ?? null,
        visibleText: clean.visibleText,
        plannedStates: prePage.states,
        platform: preEffectivePlatform,
        surfaceMode: preSurfaceMode,
        allowedCustomHexes: preCustomPaletteHexes,
        uiStyle: preDesign.uiStyle,
        radiusPreset: preDesign.tokensOverride?.radiusPreset,
        sanitized: clean.sanitized,
      });
    }
  }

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
      title: string;
      route: string;
      purpose: string;
      status: string;
      version: number;
      states: DesignPageState[];
      platform: string | null;
      sandbox_code: string | null;
    }>(sql`
      SELECT id, key, title, route, purpose, status, version, states, platform, sandbox_code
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
    const isOpenSandboxEnabled =
      design.uiStyle === "custom" &&
      design.tokensOverride?.sandboxMode === "open_sandbox";
    const txFingerprint = buildPageLintFingerprint({
      effectivePagePlatform,
      uiStyle: design.uiStyle,
      radiusPreset: design.tokensOverride?.radiusPreset,
      sandboxMode: design.tokensOverride?.sandboxMode,
      pageSurfaceModes: design.tokensOverride?.pageSurfaceModes,
      customPalette: design.tokensOverride?.customPalette,
      sharedCss: design.tokensOverride?.sharedCss ?? null,
      states: page.states,
      key: page.key,
      title: page.title,
      route: page.route,
      purpose: page.purpose,
    });
    const canReusePrecomputed =
      preFingerprint !== null && txFingerprint === preFingerprint;

    if (explicitSandboxCode) {
      if (canReusePrecomputed) {
        if (preSandboxError) {
          return {
            ok: false as const,
            code: "SANDBOX_VALIDATION_FAILED" as const,
            message: preSandboxError,
          };
        }
      } else {
        if (!isOpenSandboxEnabled) {
          return {
            ok: false as const,
            code: "SANDBOX_VALIDATION_FAILED" as const,
            message:
              'Parameter sandbox_code hanya dapat digunakan saat ui_style="custom" dan sandbox_mode="open_sandbox".',
          };
        }
        const sandboxCompiled =
          validateAndCompileOpenSandboxCode(explicitSandboxCode);
        if (!sandboxCompiled.ok) {
          return {
            ok: false as const,
            code: "SANDBOX_VALIDATION_FAILED" as const,
            message: sandboxCompiled.message,
          };
        }
      }
    }
    const resolvedSandboxCode =
      explicitSandboxCode !== undefined
        ? explicitSandboxCode
        : isOpenSandboxEnabled
          ? (page.sandbox_code ?? null)
          : null;

    let lint: ReturnType<typeof lintDesignPage>;
    if (canReusePrecomputed && preLint) {
      lint = preLint;
    } else {
      const pageSurfaceMode = resolvePageSurfaceMode({
        pageKey: page.key,
        explicitModes: design.tokensOverride?.pageSurfaceModes,
        page: {
          key: page.key,
          title: page.title,
          route: page.route,
          purpose: page.purpose,
        },
      });
      const customPaletteHexes = design.tokensOverride?.customPalette
        ? Object.values(design.tokensOverride.customPalette).filter(
            (val): val is string => typeof val === "string" && val.startsWith("#"),
          )
        : [];
      lint = lintDesignPage({
        html: clean.html,
        rawHtmlBytes,
        cssText: clean.cssText,
        sharedCss: design.tokensOverride?.sharedCss ?? null,
        visibleText: clean.visibleText,
        plannedStates: page.states,
        platform: effectivePagePlatform,
        surfaceMode: pageSurfaceMode,
        allowedCustomHexes: customPaletteHexes,
        uiStyle: design.uiStyle,
        radiusPreset: design.tokensOverride?.radiusPreset,
        sanitized: clean.sanitized,
      });
    }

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
      sandboxCode: resolvedSandboxCode,
      summary: params.summary,
      lint,
    });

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
        sandboxCode: resolvedSandboxCode,
        version: nextVersion,
        lint,
        status: nextPageStatus,
        // Keep active worker claim while open comments remain until resolve_design_comment completes.
        ...(nextPageStatus === "revising" ? {} : { claimedAt: null }),
        updatedAt: now,
      })
      .where(eq(designPages.id, page.id))
      .returning();

    await tx
      .update(projects)
      .set({ updatedAt: now })
      .where(eq(projects.id, params.projectId));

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
          or(isNull(tasks.designVersion), lt(tasks.designVersion, nextVersion)),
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

  if (
    isActivePageSnapshot &&
    (!targetVersion || targetVersion.version <= page.version)
  ) {
    const resolvedSandboxCode =
      targetVersion?.version === page.version
        ? (targetVersion.sandboxCode ?? page.sandboxCode ?? null)
        : (page.sandboxCode ?? null);
    return {
      page,
      html:
        targetVersion?.version === page.version
          ? targetVersion.html
          : (page.html ?? ""),
      sandboxCode: resolvedSandboxCode,
      hasSandboxCode: Boolean(resolvedSandboxCode),
      version: page.version,
      lint: targetVersion?.version === page.version ? targetVersion.lint : page.lint,
      versions,
      openComments,
    };
  }

  if (version !== undefined && !targetVersion) {
    return null;
  }

  const fallbackSandboxCode = targetVersion
    ? (targetVersion.sandboxCode ?? null)
    : (page.sandboxCode ?? null);
  return {
    page,
    html: targetVersion?.html ?? page.html ?? "",
    sandboxCode: fallbackSandboxCode,
    hasSandboxCode: Boolean(fallbackSandboxCode),
    version: targetVersion?.version ?? page.version,
    lint: targetVersion?.lint ?? page.lint,
    versions,
    openComments,
  };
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
