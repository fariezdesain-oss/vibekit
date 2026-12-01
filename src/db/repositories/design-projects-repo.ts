import { and, asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import { getMaxDesignPagesForPlatform } from "@/core/design-plan-validator";
import { canModifyDesignSetup } from "@/core/design-state";
import {
  computeDesignSyncState,
  EMPTY_DESIGN_SYNC_STATE,
  type DesignSyncState,
} from "@/core/sync-state";
import { getDb, withTransaction } from "@/db/client";
import { awaitForUpdate, isPgUniqueViolation } from "@/db/tx-helpers";
import {
  ensureFoundationRowInDb,
  resolveDesignFoundationBySlug,
} from "@/db/repositories/design-foundations-repo";
import {
  deleteDesignEventsInTx,
  getLatestSyncEventIds,
  recordEventInTx,
} from "@/db/repositories/events-repo";
import { listParentFeaturesWithMeta } from "@/db/repositories/features-repo";
import { getPrdCompletenessForProject } from "@/db/repositories/prd-repo";
import {
  designComments,
  designPages,
  designProjects,
  designReferences,
  prdSections,
  projects,
  tasks,
} from "@/db/schema";
import { pickReadableContrast } from "@/design/contrast";
import { sanitizeDesignCss } from "@/design/sanitize";
import {
  CUSTOM_DESIGN_UI_STYLE_SLUG,
  mergePageBackgroundPatternOverride,
  type DesignUiStyleSelection,
} from "@/design/styles/catalog";
import {
  MAX_DESIGN_PAGE_PATTERNS,
  type DesignPlatform,
  type DesignTokensOverride,
  type PageBackgroundPatternPatch,
} from "@/lib/schemas/design";
import { computePrdCompleteness } from "@/lib/schemas/prd";

function assembleDesignProjectSummary(params: {
  project: typeof projects.$inferSelect;
  design: typeof designProjects.$inferSelect | null;
  pages: Array<typeof designPages.$inferSelect>;
  openCommentsByPageId: Map<string, number>;
  prdCompleteness: ReturnType<typeof computePrdCompleteness>;
  designSync?: DesignSyncState;
}) {
  const counts = { planned: 0, drafted: 0, revising: 0, approved: 0 };
  for (const p of params.pages) {
    counts[p.status] += 1;
  }
  return {
    project: params.project,
    prdComplete: params.prdCompleteness.missing.length === 0,
    prdCompleteness: params.prdCompleteness,
    designSync: params.designSync ?? EMPTY_DESIGN_SYNC_STATE,
    design: params.design,
    pages: params.pages.map((p) => ({
      ...p,
      openComments: params.openCommentsByPageId.get(p.id) ?? 0,
    })),
    counts,
  };
}

export async function getDesignProjectSummaryForUser(
  userId: string,
  projectId: string,
  options?: { includeHtml?: boolean },
) {
  const [project] = await getDb()
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .limit(1);

  if (!project) return null;

  const includeHtml = options?.includeHtml ?? true;

  const [[design], pages, openCommentRows, prdCompleteness, syncEvents, parentFeatures] =
    await Promise.all([
      getDb()
        .select()
        .from(designProjects)
        .where(eq(designProjects.projectId, projectId))
        .limit(1),
      getDb()
        .select({
          id: designPages.id,
          projectId: designPages.projectId,
          key: designPages.key,
          title: designPages.title,
          purpose: designPages.purpose,
          route: designPages.route,
          platform: designPages.platform,
          featureKeys: designPages.featureKeys,
          sections: designPages.sections,
          states: designPages.states,
          notes: designPages.notes,
          position: designPages.position,
          status: designPages.status,
          version: designPages.version,
          html: includeHtml
            ? designPages.html
            : sql<string | null>`NULL`.as("html"),
          lint: designPages.lint,
          claimedAt: designPages.claimedAt,
          createdAt: designPages.createdAt,
          updatedAt: designPages.updatedAt,
        })
        .from(designPages)
        .where(eq(designPages.projectId, projectId))
        .orderBy(asc(designPages.position)),
      getDb()
        .select({
          pageId: designComments.pageId,
          total: count(),
        })
        .from(designComments)
        .innerJoin(designPages, eq(designComments.pageId, designPages.id))
        .where(
          and(
            eq(designPages.projectId, projectId),
            eq(designComments.status, "open"),
          ),
        )
        .groupBy(designComments.pageId),
      getPrdCompletenessForProject(projectId),
      getLatestSyncEventIds(projectId),
      listParentFeaturesWithMeta(projectId),
    ]);

  const openCommentsByPageId = new Map(
    openCommentRows.map((r) => [r.pageId, Number(r.total)]),
  );
  const designSync = computeDesignSyncState({
    designStatus: design?.status ?? "not_started",
    designPages: pages,
    parentFeatures,
    events: syncEvents,
  });

  return assembleDesignProjectSummary({
    project,
    design: design ?? null,
    pages,
    openCommentsByPageId,
    prdCompleteness,
    designSync,
  });
}

export async function listUserDesignProjects(userId: string) {
  const userProjects = await getDb()
    .select()
    .from(projects)
    .where(eq(projects.userId, userId));

  if (userProjects.length === 0) {
    return [];
  }

  const projectIds = userProjects.map((p) => p.id);

  const [designRows, pageRows, openCommentRows, prdRows] = await Promise.all([
    getDb()
      .select()
      .from(designProjects)
      .where(inArray(designProjects.projectId, projectIds)),
    getDb()
      .select({
        id: designPages.id,
        projectId: designPages.projectId,
        key: designPages.key,
        title: designPages.title,
        purpose: designPages.purpose,
        route: designPages.route,
        platform: designPages.platform,
        featureKeys: designPages.featureKeys,
        sections: designPages.sections,
        states: designPages.states,
        notes: designPages.notes,
        position: designPages.position,
        status: designPages.status,
        version: designPages.version,
        html: sql<string | null>`NULL`.as("html"),
        lint: designPages.lint,
        claimedAt: designPages.claimedAt,
        createdAt: designPages.createdAt,
        updatedAt: designPages.updatedAt,
      })
      .from(designPages)
      .where(inArray(designPages.projectId, projectIds))
      .orderBy(asc(designPages.position)),
    getDb()
      .select({
        pageId: designComments.pageId,
        total: count(),
      })
      .from(designComments)
      .innerJoin(designPages, eq(designComments.pageId, designPages.id))
      .where(
        and(
          inArray(designPages.projectId, projectIds),
          eq(designComments.status, "open"),
        ),
      )
      .groupBy(designComments.pageId),
    getDb()
      .select({
        projectId: prdSections.projectId,
        section: prdSections.section,
      })
      .from(prdSections)
      .where(inArray(prdSections.projectId, projectIds)),
  ]);

  const designByProjectId = new Map(designRows.map((d) => [d.projectId, d]));
  const openCommentsByPageId = new Map(
    openCommentRows.map((r) => [r.pageId, Number(r.total)]),
  );

  const pagesByProjectId = new Map<string, typeof pageRows>();
  for (const page of pageRows) {
    const list = pagesByProjectId.get(page.projectId) ?? [];
    list.push(page);
    pagesByProjectId.set(page.projectId, list);
  }

  const prdSectionsByProjectId = new Map<string, string[]>();
  for (const row of prdRows) {
    const list = prdSectionsByProjectId.get(row.projectId) ?? [];
    list.push(row.section);
    prdSectionsByProjectId.set(row.projectId, list);
  }

  return userProjects
    .map((project) =>
      assembleDesignProjectSummary({
        project,
        design: designByProjectId.get(project.id) ?? null,
        pages: pagesByProjectId.get(project.id) ?? [],
        openCommentsByPageId,
        prdCompleteness: computePrdCompleteness(
          prdSectionsByProjectId.get(project.id) ?? [],
        ),
      }),
    )
    .sort(
      (a, b) =>
        b.project.updatedAt.getTime() - a.project.updatedAt.getTime(),
    );
}

export async function listDesignProjectsForMcp(
  userId: string,
  scopedProjectId?: string | null,
) {
  const conditions = [eq(projects.userId, userId)];
  if (scopedProjectId) {
    conditions.push(eq(projects.id, scopedProjectId));
  }
  return getDb()
    .select({
      id: projects.id,
      title: projects.title,
    })
    .from(projects)
    .innerJoin(designProjects, eq(projects.id, designProjects.projectId))
    .where(and(...conditions))
    .orderBy(desc(projects.updatedAt))
    .limit(20);
}

function normalizeUserBrief(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
}

function isSameCustomPalette(
  a: DesignTokensOverride["customPalette"] | null | undefined,
  b: DesignTokensOverride["customPalette"] | null | undefined,
): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return (
    (a.name ?? null) === (b.name ?? null) &&
    (a.mode ?? null) === (b.mode ?? null) &&
    a.bg.toLowerCase() === b.bg.toLowerCase() &&
    a.surface.toLowerCase() === b.surface.toLowerCase() &&
    (a.surfaceAlt?.toLowerCase() ?? null) === (b.surfaceAlt?.toLowerCase() ?? null) &&
    a.text.toLowerCase() === b.text.toLowerCase() &&
    (a.muted?.toLowerCase() ?? null) === (b.muted?.toLowerCase() ?? null) &&
    (a.border?.toLowerCase() ?? null) === (b.border?.toLowerCase() ?? null) &&
    a.primary.toLowerCase() === b.primary.toLowerCase() &&
    (a.accent?.toLowerCase() ?? null) === (b.accent?.toLowerCase() ?? null) &&
    (a.success?.toLowerCase() ?? null) === (b.success?.toLowerCase() ?? null) &&
    (a.warning?.toLowerCase() ?? null) === (b.warning?.toLowerCase() ?? null) &&
    (a.danger?.toLowerCase() ?? null) === (b.danger?.toLowerCase() ?? null)
  );
}

function isSameTypography(
  a: DesignTokensOverride["typography"] | null | undefined,
  b: DesignTokensOverride["typography"] | null | undefined,
): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return (
    a.display === b.display &&
    a.body === b.body &&
    (a.mono ?? null) === (b.mono ?? null)
  );
}

function isSamePageSurfaceModes(
  a: DesignTokensOverride["pageSurfaceModes"] | null | undefined,
  b: DesignTokensOverride["pageSurfaceModes"] | null | undefined,
): boolean {
  const entriesA = Object.entries(a ?? {});
  const entriesB = Object.entries(b ?? {});
  if (entriesA.length !== entriesB.length) return false;
  const mapB = new Map(entriesB);
  return entriesA.every(([k, v]) => mapB.get(k) === v);
}

function sanitizeSharedCssInOverride(
  override: DesignTokensOverride | null | undefined,
): DesignTokensOverride | null {
  if (!override) return null;
  if (override.sharedCss === undefined) {
    return Object.keys(override).length > 0 ? override : null;
  }
  const cleanCss = sanitizeDesignCss(override.sharedCss).css;
  if (cleanCss.length > 0) {
    return {
      ...override,
      sharedCss: cleanCss,
    };
  }
  const restOverride = { ...override };
  delete restOverride.sharedCss;
  return Object.keys(restOverride).length > 0 ? restOverride : null;
}

export async function startDesignProjectTx(params: {
  userId: string;
  projectId: string;
  platform: DesignPlatform;
  foundationSlug?: string | null;
  uiStyle?: DesignUiStyleSelection;
  tokensOverride?: DesignTokensOverride | null;
  userBrief?: string | null;
}) {
  const normalizedFoundationSlug =
    typeof params.foundationSlug === "string" && params.foundationSlug.trim().length > 0
      ? params.foundationSlug.trim()
      : null;

  if (normalizedFoundationSlug) {
    const foundation = await resolveDesignFoundationBySlug(normalizedFoundationSlug);
    if (!foundation) {
      return {
        ok: false as const,
        code: "VALIDATION_FAILED" as const,
        message: `Palet warna "${normalizedFoundationSlug}" tidak ditemukan.`,
      };
    }
  }

  if (params.tokensOverride?.primary) {
    const contrast = pickReadableContrast(params.tokensOverride.primary);
    if (!contrast.ok) {
      return {
        ok: false as const,
        code: "VALIDATION_FAILED" as const,
        message: contrast.message,
      };
    }
  }
  if (params.tokensOverride?.customPalette?.primary) {
    const customContrast = pickReadableContrast(
      params.tokensOverride.customPalette.primary,
    );
    if (!customContrast.ok) {
      return {
        ok: false as const,
        code: "VALIDATION_FAILED" as const,
        message: customContrast.message,
      };
    }
  }

  return withTransaction(async (tx) => {
    const [project] = await awaitForUpdate(
      tx
        .select()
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

    const prd = await getPrdCompletenessForProject(params.projectId, tx);
    if (prd.missing.length > 0) {
      return {
        ok: false as const,
        code: "DESIGN_NOT_READY" as const,
        message: `PRD belum lengkap (${prd.done.length}/7 bagian). Selesaikan seluruh bagian PRD di VibeKit terlebih dahulu.`,
      };
    }

    const [existing] = await awaitForUpdate(
      tx
        .select()
        .from(designProjects)
        .where(eq(designProjects.projectId, params.projectId))
        .limit(1),
    );

    if (existing) {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message: "Desain untuk project ini sudah dimulai.",
      };
    }

    if (normalizedFoundationSlug) {
      await ensureFoundationRowInDb(normalizedFoundationSlug, tx);
    }

    const uiStyle: DesignUiStyleSelection =
      params.uiStyle ?? CUSTOM_DESIGN_UI_STYLE_SLUG;
    let initialTokensOverride: DesignTokensOverride | null =
      sanitizeSharedCssInOverride(params.tokensOverride);
    if (
      normalizedFoundationSlug !== null &&
      initialTokensOverride?.customPalette
    ) {
      const restOverride = { ...initialTokensOverride };
      delete restOverride.customPalette;
      initialTokensOverride =
        Object.keys(restOverride).length > 0 ? restOverride : null;
    }

    let created;
    try {
      const [insertedRow] = await tx
        .insert(designProjects)
        .values({
          projectId: params.projectId,
          platform: params.platform,
          foundationSlug: normalizedFoundationSlug,
          uiStyle,
          tokensOverride: initialTokensOverride,
          userBrief: normalizeUserBrief(params.userBrief),
          status: "planning",
        })
        .returning();
      created = insertedRow;
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        return {
          ok: false as const,
          code: "CONFLICT" as const,
          message: "Desain untuk project ini sudah dimulai.",
        };
      }
      throw err;
    }

    await recordEventInTx(tx, params.projectId, "design.status_changed", {
      status: "planning",
      platform: params.platform,
      foundationSlug: normalizedFoundationSlug,
      uiStyle,
    });

    return { ok: true as const, design: created };
  });
}

export async function getDesignRenderContextForUser(
  userId: string,
  projectId: string,
): Promise<{
  project: { id: string; language: string };
  design: typeof designProjects.$inferSelect | null;
} | null> {
  const [project] = await getDb()
    .select({ id: projects.id, language: projects.language })
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .limit(1);

  if (!project) return null;

  const [design] = await getDb()
    .select()
    .from(designProjects)
    .where(eq(designProjects.projectId, projectId))
    .limit(1);

  return { project, design: design ?? null };
}

export async function updateDesignSetupTx(params: {
  userId: string;
  projectId: string;
  platform?: DesignPlatform;
  foundationSlug?: string | null;
  uiStyle?: DesignUiStyleSelection;
  tokensOverride?: DesignTokensOverride | null;
  pageBackgroundPatternPatch?: PageBackgroundPatternPatch;
  userBrief?: string | null;
}) {
  const hasFoundationUpdate = params.foundationSlug !== undefined;
  const nextFoundationSlug =
    typeof params.foundationSlug === "string" && params.foundationSlug.trim().length > 0
      ? params.foundationSlug.trim()
      : null;

  if (hasFoundationUpdate && nextFoundationSlug) {
    const foundation = await resolveDesignFoundationBySlug(nextFoundationSlug);
    if (!foundation) {
      return {
        ok: false as const,
        code: "VALIDATION_FAILED" as const,
        message: `Palet warna "${nextFoundationSlug}" tidak ditemukan.`,
      };
    }
  }

  if (params.tokensOverride?.primary) {
    const contrast = pickReadableContrast(params.tokensOverride.primary);
    if (!contrast.ok) {
      return {
        ok: false as const,
        code: "VALIDATION_FAILED" as const,
        message: contrast.message,
      };
    }
  }
  if (params.tokensOverride?.customPalette?.primary) {
    const customContrast = pickReadableContrast(
      params.tokensOverride.customPalette.primary,
    );
    if (!customContrast.ok) {
      return {
        ok: false as const,
        code: "VALIDATION_FAILED" as const,
        message: customContrast.message,
      };
    }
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
        message: "Desain belum dimulai.",
      };
    }

    const pages = await tx
      .select({ key: designPages.key, status: designPages.status })
      .from(designPages)
      .where(eq(designPages.projectId, params.projectId));

    const hasPrimaryChange =
      params.tokensOverride !== undefined &&
      (params.tokensOverride?.primary ?? undefined) !==
        (design.tokensOverride?.primary ?? undefined);
    const hasRadiusChange =
      params.tokensOverride !== undefined &&
      (params.tokensOverride?.radiusPreset ?? undefined) !==
        (design.tokensOverride?.radiusPreset ?? undefined);
    const hasEffectChange =
      params.tokensOverride !== undefined &&
      (params.tokensOverride?.effectLevel ?? undefined) !==
        (design.tokensOverride?.effectLevel ?? undefined);
    const hasColorModeChange =
      params.tokensOverride !== undefined &&
      (params.tokensOverride?.colorMode ?? undefined) !==
        (design.tokensOverride?.colorMode ?? undefined);
    const hasCustomPaletteChange =
      params.tokensOverride !== undefined &&
      (params.tokensOverride === null
        ? Boolean(design.tokensOverride?.customPalette)
        : params.tokensOverride.customPalette !== undefined &&
          !isSameCustomPalette(
            params.tokensOverride.customPalette,
            design.tokensOverride?.customPalette,
          ));
    const hasTypographyChange =
      params.tokensOverride !== undefined &&
      (params.tokensOverride === null
        ? Boolean(design.tokensOverride?.typography)
        : params.tokensOverride.typography !== undefined &&
          !isSameTypography(
            params.tokensOverride.typography,
            design.tokensOverride?.typography,
          ));
    const normalizedIncomingSharedCss =
      params.tokensOverride?.sharedCss !== undefined
        ? sanitizeDesignCss(params.tokensOverride.sharedCss).css
        : undefined;
    const hasSharedCssChange =
      params.tokensOverride !== undefined &&
      (params.tokensOverride === null
        ? Boolean(design.tokensOverride?.sharedCss)
        : normalizedIncomingSharedCss !== undefined &&
          normalizedIncomingSharedCss !==
            (design.tokensOverride?.sharedCss ?? ""));
    const hasPageSurfaceModesChange =
      params.tokensOverride !== undefined &&
      (params.tokensOverride === null
        ? Object.keys(design.tokensOverride?.pageSurfaceModes ?? {}).length > 0
        : params.tokensOverride.pageSurfaceModes !== undefined &&
          !isSamePageSurfaceModes(
            params.tokensOverride.pageSurfaceModes,
            design.tokensOverride?.pageSurfaceModes,
          ));
    const hasDesignReadChange =
      params.tokensOverride !== undefined &&
      (params.tokensOverride === null
        ? Boolean(design.tokensOverride?.designRead)
        : params.tokensOverride.designRead !== undefined &&
          (params.tokensOverride.designRead?.trim() ?? "") !==
            (design.tokensOverride?.designRead?.trim() ?? ""));

    const isStructuralUpdate =
      params.platform !== undefined ||
      params.foundationSlug !== undefined ||
      params.uiStyle !== undefined ||
      params.userBrief !== undefined ||
      hasPrimaryChange ||
      hasRadiusChange ||
      hasEffectChange ||
      hasColorModeChange ||
      hasCustomPaletteChange ||
      hasTypographyChange ||
      hasSharedCssChange ||
      hasPageSurfaceModesChange ||
      hasDesignReadChange;

    const draftedCount = pages.filter((p) => p.status !== "planned").length;
    if (isStructuralUpdate && !canModifyDesignSetup(draftedCount)) {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message:
          "Platform, palet warna, dan gaya terkunci karena sudah ada halaman yang dibuat. Hapus desain jika ingin mulai ulang.",
      };
    }

    const targetPlatform = params.platform ?? design.platform;
    const maxPagesForTarget = getMaxDesignPagesForPlatform(targetPlatform);
    if (pages.length > maxPagesForTarget) {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message: `Jumlah halaman rencana (${pages.length}) melebihi batas maksimal platform ${targetPlatform} (${maxPagesForTarget} halaman).`,
      };
    }

    if (hasFoundationUpdate && nextFoundationSlug) {
      await ensureFoundationRowInDb(nextFoundationSlug, tx);
    }

    const effectiveFoundationSlug = hasFoundationUpdate
      ? nextFoundationSlug
      : design.foundationSlug;

    let nextTokensOverride: DesignTokensOverride | null | undefined =
      params.tokensOverride !== undefined
        ? params.tokensOverride
        : design.tokensOverride;

    if (
      params.tokensOverride !== undefined &&
      params.tokensOverride !== null &&
      params.tokensOverride.pageBackgroundPatterns === undefined &&
      design.tokensOverride?.pageBackgroundPatterns
    ) {
      nextTokensOverride = {
        ...nextTokensOverride,
        pageBackgroundPatterns: design.tokensOverride.pageBackgroundPatterns,
      };
    }

    if (
      params.tokensOverride !== undefined &&
      params.tokensOverride !== null &&
      params.tokensOverride.customPalette === undefined &&
      design.tokensOverride?.customPalette &&
      effectiveFoundationSlug === null
    ) {
      nextTokensOverride = {
        ...nextTokensOverride,
        customPalette: design.tokensOverride.customPalette,
      };
    }

    if (
      params.tokensOverride !== undefined &&
      params.tokensOverride !== null &&
      params.tokensOverride.typography === undefined &&
      design.tokensOverride?.typography
    ) {
      nextTokensOverride = {
        ...nextTokensOverride,
        typography: design.tokensOverride.typography,
      };
    }

    if (
      params.tokensOverride !== undefined &&
      params.tokensOverride !== null &&
      params.tokensOverride.sharedCss === undefined &&
      design.tokensOverride?.sharedCss
    ) {
      nextTokensOverride = {
        ...nextTokensOverride,
        sharedCss: design.tokensOverride.sharedCss,
      };
    }

    if (
      params.tokensOverride !== undefined &&
      params.tokensOverride !== null &&
      params.tokensOverride.pageSurfaceModes === undefined &&
      design.tokensOverride?.pageSurfaceModes
    ) {
      nextTokensOverride = {
        ...nextTokensOverride,
        pageSurfaceModes: design.tokensOverride.pageSurfaceModes,
      };
    }

    if (
      params.tokensOverride !== undefined &&
      params.tokensOverride !== null &&
      params.tokensOverride.designRead === undefined &&
      design.tokensOverride?.designRead
    ) {
      nextTokensOverride = {
        ...nextTokensOverride,
        designRead: design.tokensOverride.designRead,
      };
    }

    if (nextTokensOverride && nextTokensOverride.sharedCss !== undefined) {
      nextTokensOverride = sanitizeSharedCssInOverride(nextTokensOverride);
    }

    if (effectiveFoundationSlug !== null && nextTokensOverride?.customPalette) {
      const restOverride = { ...nextTokensOverride };
      delete restOverride.customPalette;
      nextTokensOverride =
        Object.keys(restOverride).length > 0 ? restOverride : null;
    }

    if (params.pageBackgroundPatternPatch) {
      const patch = params.pageBackgroundPatternPatch;
      const pageExists = pages.some((p) => p.key === patch.page_key);
      if (!pageExists) {
        return {
          ok: false as const,
          code: "VALIDATION_FAILED" as const,
          message: `Halaman "${patch.page_key}" tidak ditemukan pada proyek ini.`,
        };
      }
      const merged = mergePageBackgroundPatternOverride(
        nextTokensOverride ?? design.tokensOverride,
        patch.page_key,
        patch.entry,
      );
      if (
        merged?.pageBackgroundPatterns &&
        Object.keys(merged.pageBackgroundPatterns).length >
          MAX_DESIGN_PAGE_PATTERNS
      ) {
        return {
          ok: false as const,
          code: "VALIDATION_FAILED" as const,
          message: `Maksimal ${MAX_DESIGN_PAGE_PATTERNS} halaman pada pageBackgroundPatterns.`,
        };
      }
      nextTokensOverride = merged ?? null;
    }

    const [updated] = await tx
      .update(designProjects)
      .set({
        platform: targetPlatform,
        foundationSlug: hasFoundationUpdate
          ? nextFoundationSlug
          : design.foundationSlug,
        uiStyle: params.uiStyle ?? design.uiStyle,
        tokensOverride:
          nextTokensOverride !== undefined
            ? nextTokensOverride
            : design.tokensOverride,
        userBrief:
          params.userBrief !== undefined
            ? normalizeUserBrief(params.userBrief)
            : design.userBrief,
        updatedAt: new Date(),
      })
      .where(eq(designProjects.id, design.id))
      .returning();

    if (
      params.platform !== undefined &&
      (targetPlatform === "web" || targetPlatform === "mobile") &&
      pages.length > 0
    ) {
      await tx
        .update(designPages)
        .set({ platform: targetPlatform, updatedAt: new Date() })
        .where(eq(designPages.projectId, params.projectId));
    }

    await recordEventInTx(tx, params.projectId, "design.setup_updated", {
      platform: updated.platform,
      foundationSlug: updated.foundationSlug,
      uiStyle: updated.uiStyle,
    });

    return { ok: true as const, design: updated };
  });
}

export async function deleteDesignProjectTx(userId: string, projectId: string) {
  return withTransaction(async (tx) => {
    const [project] = await awaitForUpdate(
      tx
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
        .limit(1),
    );

    if (!project) {
      return null;
    }

    await tx
      .delete(designReferences)
      .where(eq(designReferences.projectId, projectId));
    await tx.delete(designPages).where(eq(designPages.projectId, projectId));
    const [deleted] = await tx
      .delete(designProjects)
      .where(eq(designProjects.projectId, projectId))
      .returning({ id: designProjects.id });

    if (deleted) {
      await tx
        .update(tasks)
        .set({
          designPageKey: null,
          designVersion: null,
          designStale: false,
        })
        .where(eq(tasks.projectId, projectId));

      await deleteDesignEventsInTx(tx, projectId);
      await recordEventInTx(tx, projectId, "design.status_changed", {
        status: "not_started",
      });
    }

    return deleted ?? null;
  });
}

