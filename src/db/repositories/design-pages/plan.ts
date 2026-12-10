import { and, eq, inArray } from "drizzle-orm";
import {
  validateAdditionalDesignPagesBatch,
  validateDesignPlan,
} from "@/core/design-plan-validator";
import {
  diffRemovedDesignPageKeys,
  resolveDesignPagePlatform,
} from "@/core/design-state";
import { findUncoveredDesignFeatures } from "@/core/sync-state";
import { withTransaction } from "@/db/client";
import {
  deleteDesignEventsInTx,
  recordEventInTx,
} from "@/db/repositories/events-repo";
import {
  designPages,
  designProjects,
  features,
  projects,
  tasks,
} from "@/db/schema";
import { awaitForUpdate, isPgUniqueViolation } from "@/db/tx-helpers";
import { pickReadableContrast } from "@/design/contrast";
import { sanitizeDesignCss } from "@/design/sanitize";
import type {
  DesignCustomPalette,
  DesignCustomTypography,
  DesignPlanPageInput,
  DesignPluginId,
  DesignSandboxMode,
  DesignSurfaceMode,
} from "@/lib/schemas/design";

export async function saveDesignPlanTx(params: {
  userId: string;
  projectId: string;
  pages: DesignPlanPageInput[];
  source: "mcp" | "user";
  customPalette?: DesignCustomPalette | null;
  typography?: DesignCustomTypography | null;
  sharedCss?: string | null;
  designRead?: string | null;
  enabledPlugins?: DesignPluginId[];
  sandboxMode?: DesignSandboxMode;
  sandboxDependencies?: Record<string, string> | null;
}) {
  try {
    return await withTransaction(async (tx) => {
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
        title: features.title,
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
    const uncoveredLaterPhaseFeatures = findUncoveredDesignFeatures(
      parentFeatures.map((f) => ({
        key: f.key,
        title: f.title,
        phase: f.phase,
      })),
      params.pages.map((p) => ({ featureKeys: p.feature_keys })),
    ).uncoveredLaterPhase;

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

    if (
      params.sandboxMode === "open_sandbox" &&
      design.uiStyle !== "custom"
    ) {
      return {
        ok: false as const,
        code: "VALIDATION_FAILED" as const,
        errors: [
          'Mode "Open Sandbox" hanya dapat diaktifkan pada Mode Gaya Bebas ("custom").',
        ],
      };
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

    const inserted = await tx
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
    if (params.customPalette === null) {
      if (design.foundationSlug === null && nextTokensOverride?.customPalette) {
        shouldUpdateTokensOverride = true;
        const rest = { ...(nextTokensOverride ?? {}) };
        delete rest.customPalette;
        nextTokensOverride = Object.keys(rest).length > 0 ? rest : null;
      }
    } else if (params.customPalette && design.foundationSlug === null) {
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
    if (params.typography === null) {
      if (nextTokensOverride?.typography) {
        shouldUpdateTokensOverride = true;
        const rest = { ...(nextTokensOverride ?? {}) };
        delete rest.typography;
        nextTokensOverride = Object.keys(rest).length > 0 ? rest : null;
      }
    } else if (params.typography) {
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

    const explicitPageSurfaceModes: Record<string, DesignSurfaceMode> = {};
    for (const p of params.pages) {
      if (p.surface_mode) {
        explicitPageSurfaceModes[p.key] = p.surface_mode;
      }
    }
    if (Object.keys(explicitPageSurfaceModes).length > 0) {
      shouldUpdateTokensOverride = true;
      nextTokensOverride = {
        ...(nextTokensOverride ?? {}),
        pageSurfaceModes: explicitPageSurfaceModes,
      };
    } else if (nextTokensOverride?.pageSurfaceModes !== undefined) {
      if (params.source === "user") {
        const retainedKeys = new Set(params.pages.map((p) => p.key));
        const retainedModes: Record<string, DesignSurfaceMode> = {};
        for (const [k, v] of Object.entries(nextTokensOverride.pageSurfaceModes)) {
          if (retainedKeys.has(k)) {
            retainedModes[k] = v;
          }
        }
        const prevCount = Object.keys(nextTokensOverride.pageSurfaceModes).length;
        const nextCount = Object.keys(retainedModes).length;
        if (nextCount !== prevCount) {
          shouldUpdateTokensOverride = true;
          if (nextCount > 0) {
            nextTokensOverride = {
              ...(nextTokensOverride ?? {}),
              pageSurfaceModes: retainedModes,
            };
          } else {
            const restOverride = { ...nextTokensOverride };
            delete restOverride.pageSurfaceModes;
            nextTokensOverride =
              Object.keys(restOverride).length > 0 ? restOverride : null;
          }
        }
      } else {
        shouldUpdateTokensOverride = true;
        const restOverride = { ...nextTokensOverride };
        delete restOverride.pageSurfaceModes;
        nextTokensOverride =
          Object.keys(restOverride).length > 0 ? restOverride : null;
      }
    }

    if (params.designRead !== undefined) {
      const cleanedRead = params.designRead?.trim() ?? "";
      if (cleanedRead.length >= 10) {
        shouldUpdateTokensOverride = true;
        nextTokensOverride = {
          ...(nextTokensOverride ?? {}),
          designRead: cleanedRead,
        };
      } else if (nextTokensOverride?.designRead !== undefined) {
        shouldUpdateTokensOverride = true;
        const restOverride = { ...nextTokensOverride };
        delete restOverride.designRead;
        nextTokensOverride =
          Object.keys(restOverride).length > 0 ? restOverride : null;
      }
    }

    if (params.enabledPlugins !== undefined) {
      shouldUpdateTokensOverride = true;
      if (params.enabledPlugins.length > 0) {
        nextTokensOverride = {
          ...(nextTokensOverride ?? {}),
          enabledPlugins: params.enabledPlugins,
        };
      } else if (nextTokensOverride?.enabledPlugins !== undefined) {
        const restOverride = { ...nextTokensOverride };
        delete restOverride.enabledPlugins;
        nextTokensOverride =
          Object.keys(restOverride).length > 0 ? restOverride : null;
      }
    }

    if (params.sandboxMode !== undefined) {
      shouldUpdateTokensOverride = true;
      nextTokensOverride = {
        ...(nextTokensOverride ?? {}),
        sandboxMode: params.sandboxMode,
      };
    }

    if (params.sandboxDependencies !== undefined) {
      shouldUpdateTokensOverride = true;
      if (
        params.sandboxDependencies &&
        Object.keys(params.sandboxDependencies).length > 0
      ) {
        nextTokensOverride = {
          ...(nextTokensOverride ?? {}),
          sandboxDependencies: params.sandboxDependencies,
        };
      } else if (nextTokensOverride?.sandboxDependencies !== undefined) {
        const restOverride = { ...nextTokensOverride };
        delete restOverride.sandboxDependencies;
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

    await tx
      .update(projects)
      .set({ updatedAt: now })
      .where(eq(projects.id, params.projectId));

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
      uncoveredLaterPhaseFeatures,
    };
    });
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
}

export async function addDesignPagesTx(params: {
  userId: string;
  projectId: string;
  pages: DesignPlanPageInput[];
  source: "mcp" | "user";
}) {
  try {
    return await withTransaction(async (tx) => {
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
        featureKeys: designPages.featureKeys,
      })
      .from(designPages)
      .where(eq(designPages.projectId, params.projectId));

    const featureRows = await tx
      .select({
        key: features.key,
        title: features.title,
        phase: features.phase,
        parentId: features.parentId,
      })
      .from(features)
      .where(eq(features.projectId, params.projectId));
    const parentFeatures = featureRows.filter((f) => f.parentId === null);
    const validFeatureKeys = new Set(parentFeatures.map((f) => f.key));
    const uncoveredLaterPhaseFeatures = findUncoveredDesignFeatures(
      parentFeatures.map((f) => ({
        key: f.key,
        title: f.title,
        phase: f.phase,
      })),
      [
        ...existingPages.map((p) => ({ featureKeys: p.featureKeys })),
        ...params.pages.map((p) => ({ featureKeys: p.feature_keys })),
      ],
    ).uncoveredLaterPhase;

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

    const inserted = await tx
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

    const extraSurfaceModes: Record<string, DesignSurfaceMode> = {};
    for (const page of params.pages) {
      if (page.surface_mode) {
        extraSurfaceModes[page.key] = page.surface_mode;
      }
    }
    if (Object.keys(extraSurfaceModes).length > 0) {
      await tx
        .update(designProjects)
        .set({
          tokensOverride: {
            ...(design.tokensOverride ?? {}),
            pageSurfaceModes: {
              ...(design.tokensOverride?.pageSurfaceModes ?? {}),
              ...extraSurfaceModes,
            },
          },
          updatedAt: new Date(),
        })
        .where(eq(designProjects.id, design.id));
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
      uncoveredLaterPhaseFeatures,
    };
    });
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
    uncoveredLaterPhaseFeatures: res.uncoveredLaterPhaseFeatures,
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
