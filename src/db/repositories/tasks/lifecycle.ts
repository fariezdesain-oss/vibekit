import { and, asc, eq, inArray, sql } from "drizzle-orm";
import {
  buildTaskAuthContract,
  isAuthRelatedTask,
} from "@/core/auth-policy";
import {
  findUnlinkedDesignPages,
  resolveDesignPagePlatform,
} from "@/core/design-state";
import type { DesignReferenceKind } from "@/core/design-references";
import { stageAtLeast } from "@/core/state-machine";
import {
  MAX_RETRYABLE_ATTEMPTS,
  pickNextEligibleTask,
  STALE_CLAIM_MS,
} from "@/core/task-picker";
import { validateTasksBatch } from "@/core/task-validator";
import { getDb, withTransaction, type AppDatabase, type DbTransaction } from "@/db/client";
import { resolveProjectAuthPolicyFromProject } from "@/db/repositories/auth-policy-repo";
import { resolveDesignFoundationBySlug } from "@/db/repositories/design-foundations-repo";
import {
  deleteTaskEventsInTx,
  recordEventInTx,
} from "@/db/repositories/events-repo";
import {
  loadFeatureBoundariesMapTx,
  loadFeatureMapAndBoundariesTx,
  MAX_TASKS_PER_PROJECT,
  syncProjectStageFromTasksTx,
} from "@/db/repositories/tasks/shared";
import { DEFAULT_STARTER_TEMPLATES } from "@/db/repositories/templates-repo";
import {
  designPages,
  designProjects,
  designReferences,
  features,
  prdSections,
  projectAttachments,
  projects,
  tasks,
  templates,
} from "@/db/schema";
import { awaitForKeyShare, awaitForUpdate, isPgUniqueViolation } from "@/db/tx-helpers";
import { listCraftGuideResourceUris } from "@/design/craft-guides";
import { buildResolvedDesignArtifacts } from "@/design/resolved-artifacts";
import { formatDesignUiStyleDisplayName } from "@/design/styles/catalog";
import {
  buildDesignMotionContractForTask,
  buildDesignPatternCssForPage,
  buildKitCssResourceUri,
  buildTaskCraftHandoff,
  isThemeOrFoundationTask,
  type DesignTaskMotionContract,
} from "@/design/task-handoff";
import type { DesignCraftScoreSummary } from "@/design/types";
import { extractPrimaryFontName } from "@/design/typography";
import type {
  DesignCustomPalette,
  DesignEffectLevel,
  DesignSurfaceMode,
  DesignTokensOverride,
} from "@/lib/schemas/design";
import type { FeaturePriority } from "@/lib/schemas/structure";
import {
  isSystemFoundationFeatureKey,
  type TaskItemInput,
  type TaskStatus,
} from "@/lib/schemas/task";

async function loadDesignArtifactsForClaim(params: {
  db: AppDatabase | DbTransaction;
  projectId: string;
  projectTitle: string;
  targetPageKey?: string | null;
}) {
  const [designProj] = await params.db
    .select()
    .from(designProjects)
    .where(eq(designProjects.projectId, params.projectId))
    .limit(1);
  if (!designProj) {
    return null;
  }

  const allDesignPages = await params.db
    .select({
      id: designPages.id,
      key: designPages.key,
      title: designPages.title,
      route: designPages.route,
      purpose: designPages.purpose,
      platform: designPages.platform,
      sections: designPages.sections,
      states: designPages.states,
      status: designPages.status,
      version: designPages.version,
      lint: designPages.lint,
      position: designPages.position,
      html: params.targetPageKey
        ? sql<string | null>`CASE WHEN ${designPages.key} = ${params.targetPageKey} THEN ${designPages.html} ELSE NULL END`.as(
            "html",
          )
        : sql<string | null>`NULL`.as("html"),
      sandboxCode: params.targetPageKey
        ? sql<string | null>`CASE WHEN ${designPages.key} = ${params.targetPageKey} THEN ${designPages.sandboxCode} ELSE NULL END`.as(
            "sandbox_code",
          )
        : sql<string | null>`NULL`.as("sandbox_code"),
    })
    .from(designPages)
    .where(eq(designPages.projectId, params.projectId))
    .orderBy(asc(designPages.position));

  const foundation = designProj.foundationSlug
    ? await resolveDesignFoundationBySlug(designProj.foundationSlug, params.db)
    : null;
  if (designProj.foundationSlug && !foundation) {
    return { missingFoundation: true as const };
  }

  const featureRows = await params.db
    .select({ title: features.title })
    .from(features)
    .where(eq(features.projectId, params.projectId));
  const refRows = await params.db
    .select({
      filename: designReferences.filename,
      kind: designReferences.kind,
      mimeType: designReferences.mimeType,
      sizeBytes: designReferences.sizeBytes,
    })
    .from(designReferences)
    .where(eq(designReferences.projectId, params.projectId));

  const artifacts = buildResolvedDesignArtifacts({
    projectTitle: params.projectTitle,
    platform: designProj.platform,
    foundation,
    uiStyle: designProj.uiStyle,
    tokensOverride: designProj.tokensOverride,
    featureNames: featureRows.map((f) => f.title),
    pages: allDesignPages,
    userBrief: designProj.userBrief,
    references: refRows,
    designNotes: designProj.designNotes,
  });

  const typography = {
    display: extractPrimaryFontName(
      artifacts.tokens.font.display,
      "Plus Jakarta Sans",
    ),
    body: extractPrimaryFontName(artifacts.tokens.font.body, "Inter"),
    mono: extractPrimaryFontName(artifacts.tokens.font.mono, "JetBrains Mono"),
  };
  const motionStack = buildDesignMotionContractForTask({
    uiStyle: designProj.uiStyle,
    effectLevel: artifacts.effectLevel,
    enabledPlugins: designProj.tokensOverride?.enabledPlugins ?? null,
  });

  const tokensOverride =
    (designProj.tokensOverride as DesignTokensOverride | null | undefined) ??
    null;

  return {
    missingFoundation: false as const,
    designProj,
    tokensOverride,
    allDesignPages,
    refRows,
    artifacts,
    typography,
    motionStack,
    kitCssResourceUri: artifacts.isCustomStyle
      ? null
      : buildKitCssResourceUri(params.projectId),
    guideResourceUris: listCraftGuideResourceUris(),
  };
}

export async function createTasksTx(params: {
  userId: string;
  projectId: string;
  mode: "append" | "replace";
  items: TaskItemInput[];
}) {
  try {
    return await withTransaction(async (tx) => {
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
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    if (
      !stageAtLeast(project.stage, "prd") ||
      (project.stage === "prd" && project.prdApprovedAt === null)
    ) {
      return {
        ok: false as const,
        code: "FORBIDDEN_STAGE" as const,
        errors: [
          'Daftar task hanya dapat dibuat setelah PRD disetujui ("Buka Kanban Task").',
        ],
      };
    }

    const { validFeatures, featureBoundariesMap } =
      await loadFeatureMapAndBoundariesTx(tx, params.projectId);

    const existingRows = await tx
      .select({
        key: tasks.key,
        status: tasks.status,
        dependsOn: tasks.dependsOn,
        position: tasks.position,
      })
      .from(tasks)
      .where(eq(tasks.projectId, params.projectId));

    const targetTotal =
      params.mode === "replace"
        ? params.items.length
        : existingRows.length + params.items.length;

    if (targetTotal > MAX_TASKS_PER_PROJECT) {
      return {
        ok: false as const,
        code: "QUOTA_EXCEEDED" as const,
        errors: [`Maksimal ${MAX_TASKS_PER_PROJECT} task per project.`],
      };
    }

    const validation = validateTasksBatch(params.items, {
      mode: params.mode,
      existingTasks: existingRows.map((r) => ({
        key: r.key,
        status: r.status,
        dependsOn: r.dependsOn,
      })),
      validFeatures,
    });

    if (!validation.valid) {
      return {
        ok: false as const,
        code: validation.code,
        errors: validation.errors,
      };
    }

    const boundaryErrors: string[] = [];
    for (const item of params.items) {
      if (isSystemFoundationFeatureKey(item.feature_key)) continue;
      const parentBoundaries = featureBoundariesMap.get(item.feature_key);
      const hasFeatureNonGoals = (parentBoundaries?.nonGoals.length ?? 0) > 0;
      const hasTaskOutOfScope = (item.out_of_scope?.length ?? 0) > 0;
      if (!hasFeatureNonGoals && !hasTaskOutOfScope) {
        boundaryErrors.push(
          `Task "${item.key}": fitur "${item.feature_key}" belum memiliki non_goals di Struktur sehingga task wajib menyertakan minimal 1 butir out_of_scope (hal yang dilarang/tidak boleh dilakukan).`,
        );
      }
    }
    if (boundaryErrors.length > 0) {
      return {
        ok: false as const,
        code: "VALIDATION_FAILED" as const,
        errors: boundaryErrors,
      };
    }

    const designPageVersionsByKey = new Map<string, number>();
    const requestedPageKeys = [
      ...new Set(
        params.items
          .map((item) => item.design_page_key)
          .filter((k): k is string => Boolean(k)),
      ),
    ];
    if (requestedPageKeys.length > 0) {
      const pageRows = await tx
        .select({ key: designPages.key, version: designPages.version })
        .from(designPages)
        .where(
          and(
            eq(designPages.projectId, params.projectId),
            inArray(designPages.key, requestedPageKeys),
          ),
        );
      for (const row of pageRows) {
        designPageVersionsByKey.set(row.key, row.version);
      }
      const missingPages = requestedPageKeys.filter(
        (k) => !designPageVersionsByKey.has(k),
      );
      if (missingPages.length > 0) {
        return {
          ok: false as const,
          code: "VALIDATION_FAILED" as const,
          errors: [
            `design_page_key tidak ditemukan di DesignKit: ${missingPages.join(", ")}.`,
          ],
        };
      }
    }

    let startPosition = 0;
    if (params.mode === "replace") {
      await tx.delete(tasks).where(eq(tasks.projectId, params.projectId));
      await deleteTaskEventsInTx(
        tx,
        params.projectId,
        existingRows.map((r) => r.key),
      );
    } else {
      startPosition =
        existingRows.reduce((max, r) => Math.max(max, r.position), -1) + 1;
    }

    const inserted = await tx
      .insert(tasks)
      .values(
        params.items.map((item, idx) => ({
          projectId: params.projectId,
          key: item.key,
          title: item.title,
          description: item.description,
          featureKey: item.feature_key,
          subFeatureKey: item.sub_feature_key ?? null,
          phase: item.phase,
          priority: item.priority,
          acceptanceCriteria: item.acceptance_criteria,
          outOfScope: item.out_of_scope ?? [],
          dependsOn: item.depends_on,
          status: "todo" as const,
          position: startPosition + idx,
          designPageKey: item.design_page_key ?? null,
          designVersion: item.design_page_key
            ? (designPageVersionsByKey.get(item.design_page_key) ?? 0)
            : null,
        })),
      )
      .returning();

    const now = new Date();
    let nextStage = project.stage;
    if (!stageAtLeast(project.stage, "tasks")) {
      nextStage = "tasks";
      await tx
        .update(projects)
        .set({ stage: "tasks", updatedAt: now })
        .where(eq(projects.id, params.projectId));
    } else {
      const synced = await syncProjectStageFromTasksTx(
        tx,
        params.projectId,
        project.stage,
        now,
        { executionApproved: Boolean(project.executionApprovedAt) },
      );
      nextStage = synced.nextStage;
    }

    await recordEventInTx(tx, params.projectId, "tasks.created", {
      count: inserted.length,
      mode: params.mode,
    });

    const allDesignPageRows = await tx
      .select({ key: designPages.key })
      .from(designPages)
      .where(eq(designPages.projectId, params.projectId))
      .orderBy(asc(designPages.position));

    let unlinkedDesignPages: string[] = [];
    if (allDesignPageRows.length > 0) {
      const allTaskPageRows = await tx
        .select({ designPageKey: tasks.designPageKey })
        .from(tasks)
        .where(eq(tasks.projectId, params.projectId));
      unlinkedDesignPages = findUnlinkedDesignPages(
        allDesignPageRows.map((p) => p.key),
        allTaskPageRows.map((t) => t.designPageKey),
      );
    }

    return {
      ok: true as const,
      project: {
        ...project,
        stage: nextStage,
        updatedAt: now,
      },
      tasks: inserted,
      unlinkedDesignPages,
    };
    });
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        errors: ["Terjadi konflik key task. Coba lagi."],
      };
    }
    throw err;
  }
}

export async function claimNextTaskTx(userId: string, projectId: string) {
  const txResult = await withTransaction(async (tx) => {
    const [project] = await awaitForKeyShare(
      tx
        .select()
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
        .limit(1),
    );

    if (!project) {
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    if (
      !stageAtLeast(project.stage, "tasks") ||
      (project.stage === "tasks" && project.executionApprovedAt === null)
    ) {
      return { ok: false as const, code: "FORBIDDEN_STAGE" as const };
    }

    const now = new Date();
    const staleCutoff = new Date(now.getTime() - STALE_CLAIM_MS);

    const lockedResult = await tx.execute<{
      id: string;
      key: string;
      title: string;
      description: string;
      feature_key: string;
      sub_feature_key: string | null;
      phase: number;
      priority: FeaturePriority;
      acceptance_criteria: string[];
      out_of_scope: string[];
      depends_on: string[];
      status: TaskStatus;
      attempts: number;
      position: number;
      design_page_key: string | null;
    }>(sql`
      SELECT t.id, t.key, t.title, t.description, t.feature_key, t.sub_feature_key,
             t.phase, t.priority, t.acceptance_criteria, t.out_of_scope, t.depends_on, t.status,
             t.attempts, t.position, t.design_page_key
      FROM tasks t
      WHERE t.project_id = ${projectId}
        AND (
          t.status = 'todo'
          OR (t.status = 'failed' AND t.retryable = true AND t.attempts < ${MAX_RETRYABLE_ATTEMPTS})
          OR (t.status = 'in_progress' AND (t.claimed_at IS NULL OR t.claimed_at < ${staleCutoff}))
        )
        AND NOT EXISTS (
          SELECT 1
          FROM jsonb_array_elements_text(t.depends_on) AS dep(dep_key)
          LEFT JOIN tasks dt ON dt.project_id = t.project_id AND dt.key = dep.dep_key
          WHERE dt.id IS NULL OR dt.status <> 'done'
        )
        AND (
          t.design_page_key IS NULL
          OR NOT EXISTS (
            SELECT 1
            FROM design_pages dp
            WHERE dp.project_id = t.project_id
              AND dp.key = t.design_page_key
              AND dp.status <> 'approved'
          )
        )
      ORDER BY CASE WHEN t.status = 'failed' THEN 1 ELSE 0 END ASC,
               t.phase ASC,
               CASE t.priority WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END DESC,
               t.position ASC,
               length(t.key) ASC,
               t.key ASC
      LIMIT 1
      FOR UPDATE OF t SKIP LOCKED
    `);

    const claimedRow = lockedResult.rows[0];

    if (!claimedRow) {
      const allRows = await tx
        .select({
          id: tasks.id,
          key: tasks.key,
          phase: tasks.phase,
          priority: tasks.priority,
          position: tasks.position,
          status: tasks.status,
          dependsOn: tasks.dependsOn,
          claimedAt: tasks.claimedAt,
          retryable: tasks.retryable,
          attempts: tasks.attempts,
          designPageKey: tasks.designPageKey,
        })
        .from(tasks)
        .where(eq(tasks.projectId, projectId));
      const pageStatusRows = await tx
        .select({ key: designPages.key, status: designPages.status })
        .from(designPages)
        .where(eq(designPages.projectId, projectId));

      const pageStatusMap = new Map(pageStatusRows.map((p) => [p.key, p.status]));
      const picked = pickNextEligibleTask(
        allRows.map((r) => ({
          ...r,
          designPageStatus: r.designPageKey
            ? (pageStatusMap.get(r.designPageKey) ?? null)
            : null,
        })),
        now,
      );
      return {
        ok: true as const,
        project,
        task: null,
        reason: picked.task === null ? picked.reason : ("waiting_in_progress" as const),
        waitingPages: picked.task === null ? picked.waitingPages : undefined,
      };
    }

    let claimedDesignVersion: number | null = null;
    if (claimedRow.design_page_key) {
      const pageVersions = await tx
        .select({ key: designPages.key, version: designPages.version })
        .from(designPages)
        .where(eq(designPages.projectId, projectId))
        .orderBy(asc(designPages.position));
      const matchedVersion = pageVersions.find(
        (p) => p.key === claimedRow.design_page_key,
      );
      if (matchedVersion) {
        claimedDesignVersion = matchedVersion.version;
      }
    }

    const [updatedTask] = await tx
      .update(tasks)
      .set({
        status: "in_progress",
        claimedAt: now,
        attempts: claimedRow.attempts + 1,
        ...(claimedDesignVersion !== null
          ? { designVersion: claimedDesignVersion, designStale: false }
          : {}),
      })
      .where(eq(tasks.id, claimedRow.id))
      .returning();

    const nextStage =
      project.stage === "tasks" ? "implementation" : project.stage;
    await tx
      .update(projects)
      .set({ stage: nextStage, updatedAt: now })
      .where(eq(projects.id, projectId));

    await recordEventInTx(tx, projectId, "task.claimed", {
      key: updatedTask.key,
      attempts: updatedTask.attempts,
    });

    return {
      ok: true as const,
      project: {
        ...project,
        stage: nextStage,
        updatedAt: now,
      },
      task: updatedTask,
      claimedMeta: {
        key: claimedRow.key,
        featureKey: claimedRow.feature_key,
        title: claimedRow.title,
        description: claimedRow.description,
        designPageKey: claimedRow.design_page_key,
        attempts: updatedTask.attempts ?? claimedRow.attempts + 1,
      },
    };
  });

  if (!txResult.ok) {
    return txResult;
  }
  if (!("task" in txResult) || !txResult.task) {
    return {
      ok: true as const,
      project: txResult.project,
      task: null,
      reason: txResult.reason,
      waitingPages: txResult.waitingPages,
    };
  }

  const db = getDb();
  const claimedProject = txResult.project;
  const claimedMeta = txResult.claimedMeta;

  let designContext:
    | {
        platform: string;
        ui_style: string;
        ui_style_name: string;
        is_custom_style: boolean;
        effect_level: DesignEffectLevel;
        design_read: string | null;
        custom_palette: DesignCustomPalette | null;
        reference_count: number;
        references_meta: Array<{
          filename: string;
          kind: DesignReferenceKind;
          mime_type: string;
        }>;
        kit_css_resource_uri: string | null;
        craft_checklist: string[];
        guide_resource_uris: ReturnType<typeof listCraftGuideResourceUris>;
        typography: { display: string; body: string; mono: string };
        shared_css: string | null;
        design_md: string;
        css_variables: string;
        motion_stack: DesignTaskMotionContract;
        pattern_css: string | null;
        enabled_plugins: string[];
        sandbox_mode: "standard" | "open_sandbox";
        sandbox_dependencies: Record<string, string> | null;
        page: {
          key: string;
          title: string;
          route: string;
          surface_mode: DesignSurfaceMode;
          craft_score: DesignCraftScoreSummary | null;
          sections: string[];
          states: string[];
          version: number;
          has_sandbox_code: boolean;
          sandbox_code?: string;
          sandbox_code_omitted?: boolean;
          html?: string;
          html_omitted?: boolean;
        };
      }
    | undefined;
  let deletedDesignPageWarning = false;

  if (claimedMeta.designPageKey) {
    const loaded = await loadDesignArtifactsForClaim({
      db,
      projectId,
      projectTitle: claimedProject.title,
      targetPageKey: claimedMeta.designPageKey,
    });
    const matchedPage =
      loaded && !loaded.missingFoundation
        ? loaded.allDesignPages.find(
            (p) => p.key === claimedMeta.designPageKey,
          )
        : undefined;

    if (!loaded) {
      deletedDesignPageWarning = true;
    } else if (loaded.missingFoundation) {
      // Keep warning false if foundation record itself failed to resolve
    } else if (!matchedPage) {
      deletedDesignPageWarning = true;
    } else {
      const effectivePagePlatform = resolveDesignPagePlatform(
        matchedPage.platform,
        loaded.designProj.platform,
      );
      const rawHtml = matchedPage.html ?? "";
      const htmlBytes = Buffer.byteLength(rawHtml, "utf8");
      const omitHtml = htmlBytes > 40_960;
      const rawSandboxCode = matchedPage.sandboxCode ?? null;
      const sandboxBytes = rawSandboxCode
        ? Buffer.byteLength(rawSandboxCode, "utf8")
        : 0;
      const omitSandbox = sandboxBytes > 40_960;
      const craftHandoff = buildTaskCraftHandoff({
        uiStyle: loaded.designProj.uiStyle,
        tokensOverride: loaded.tokensOverride,
        page: {
          key: matchedPage.key,
          title: matchedPage.title,
          route: matchedPage.route,
          purpose: matchedPage.purpose,
          lint: matchedPage.lint ?? null,
        },
        language: claimedProject.language,
      });
      designContext = {
        platform: effectivePagePlatform,
        ui_style: loaded.designProj.uiStyle,
        ui_style_name: formatDesignUiStyleDisplayName(
          loaded.designProj.uiStyle,
        ),
        is_custom_style: loaded.artifacts.isCustomStyle,
        effect_level: loaded.artifacts.effectLevel,
        design_read: craftHandoff.design_read,
        custom_palette: loaded.tokensOverride?.customPalette ?? null,
        reference_count: loaded.refRows.length,
        references_meta: loaded.refRows.map((r) => ({
          filename: r.filename,
          kind: r.kind,
          mime_type: r.mimeType,
        })),
        kit_css_resource_uri: loaded.kitCssResourceUri,
        craft_checklist: craftHandoff.craft_checklist,
        guide_resource_uris: craftHandoff.guide_resource_uris,
        typography: loaded.typography,
        shared_css: loaded.tokensOverride?.sharedCss ?? null,
        design_md: loaded.artifacts.designMd,
        css_variables: loaded.artifacts.cssVariables,
        motion_stack: loaded.motionStack,
        pattern_css: buildDesignPatternCssForPage({
          uiStyle: loaded.designProj.uiStyle,
          tokensOverride: loaded.designProj.tokensOverride,
          pageKey: matchedPage.key,
        }),
        enabled_plugins: loaded.tokensOverride?.enabledPlugins ?? [],
        sandbox_mode:
          loaded.artifacts.isCustomStyle &&
          loaded.tokensOverride?.sandboxMode === "open_sandbox"
            ? "open_sandbox"
            : "standard",
        sandbox_dependencies:
          loaded.tokensOverride?.sandboxDependencies ?? null,
        page: {
          key: matchedPage.key,
          title: matchedPage.title,
          route: matchedPage.route,
          surface_mode: craftHandoff.surface_mode,
          craft_score: craftHandoff.craft_score,
          sections: matchedPage.sections,
          states: matchedPage.states,
          version: matchedPage.version,
          has_sandbox_code: Boolean(rawSandboxCode),
          ...(rawSandboxCode
            ? omitSandbox
              ? { sandbox_code_omitted: true }
              : { sandbox_code: rawSandboxCode }
            : {}),
          ...(omitHtml ? { html_omitted: true } : { html: rawHtml }),
        },
      };
    }
  }

  const prdRows = await db
    .select({ section: prdSections.section, content: prdSections.content })
    .from(prdSections)
    .where(eq(prdSections.projectId, projectId));
  const prdMap = new Map(prdRows.map((r) => [r.section, r.content]));

  let templateRepoUrl: string | undefined;
  if (claimedProject.templateSlug) {
    const [tpl] = await db
      .select({ repoUrl: templates.repoUrl })
      .from(templates)
      .where(
        and(
          eq(templates.slug, claimedProject.templateSlug),
          eq(templates.active, true),
        ),
      )
      .limit(1);
    templateRepoUrl =
      tpl?.repoUrl ??
      DEFAULT_STARTER_TEMPLATES.find((t) => t.slug === claimedProject.templateSlug)
        ?.repoUrl;
  }

  const [progressCounts] = await db
    .select({
      totalDone: sql<number>`count(*) filter (where ${tasks.status} = 'done')`,
      totalInProgress: sql<number>`count(*) filter (where ${tasks.status} = 'in_progress')`,
    })
    .from(tasks)
    .where(eq(tasks.projectId, projectId));

  const isFirstTask =
    Number(progressCounts?.totalDone ?? 0) === 0 &&
    Number(progressCounts?.totalInProgress ?? 0) <= 1 &&
    claimedMeta.attempts === 1;

  let designFoundationContext:
    | {
        platform: string;
        ui_style: string;
        ui_style_name: string;
        is_custom_style: boolean;
        effect_level: DesignEffectLevel;
        design_read: string | null;
        custom_palette: DesignCustomPalette | null;
        reference_count: number;
        references_meta: Array<{
          filename: string;
          kind: DesignReferenceKind;
          mime_type: string;
        }>;
        kit_css_resource_uri: string | null;
        guide_resource_uris: ReturnType<typeof listCraftGuideResourceUris>;
        typography: { display: string; body: string; mono: string };
        css_variables: string;
        shared_css: string | null;
        design_md: string;
        motion_stack: DesignTaskMotionContract;
        pattern_css: string | null;
        enabled_plugins: string[];
        sandbox_mode: "standard" | "open_sandbox";
        sandbox_dependencies: Record<string, string> | null;
      }
    | undefined;

  if (
    !claimedMeta.designPageKey &&
    isThemeOrFoundationTask({
      key: claimedMeta.key,
      featureKey: claimedMeta.featureKey,
      title: claimedMeta.title,
      description: claimedMeta.description,
      isFirstTask,
    })
  ) {
    const loaded = await loadDesignArtifactsForClaim({
      db,
      projectId,
      projectTitle: claimedProject.title,
    });
    if (loaded && !loaded.missingFoundation) {
      designFoundationContext = {
        platform: loaded.designProj.platform,
        ui_style: loaded.designProj.uiStyle,
        ui_style_name: formatDesignUiStyleDisplayName(
          loaded.designProj.uiStyle,
        ),
        is_custom_style: loaded.artifacts.isCustomStyle,
        effect_level: loaded.artifacts.effectLevel,
        design_read: loaded.tokensOverride?.designRead ?? null,
        custom_palette: loaded.tokensOverride?.customPalette ?? null,
        reference_count: loaded.refRows.length,
        references_meta: loaded.refRows.map((r) => ({
          filename: r.filename,
          kind: r.kind,
          mime_type: r.mimeType,
        })),
        kit_css_resource_uri: loaded.kitCssResourceUri,
        guide_resource_uris: loaded.guideResourceUris,
        typography: loaded.typography,
        css_variables: loaded.artifacts.cssVariables,
        shared_css: loaded.tokensOverride?.sharedCss ?? null,
        design_md: loaded.artifacts.designMd,
        motion_stack: loaded.motionStack,
        pattern_css: buildDesignPatternCssForPage({
          uiStyle: loaded.designProj.uiStyle,
          tokensOverride: loaded.designProj.tokensOverride,
        }),
        enabled_plugins: loaded.tokensOverride?.enabledPlugins ?? [],
        sandbox_mode:
          loaded.artifacts.isCustomStyle &&
          loaded.tokensOverride?.sandboxMode === "open_sandbox"
            ? "open_sandbox"
            : "standard",
        sandbox_dependencies:
          loaded.tokensOverride?.sandboxDependencies ?? null,
      };
    }
  }

  const rawAttachmentRows = await db
    .select({
      id: projectAttachments.id,
      filename: projectAttachments.filename,
      kind: projectAttachments.kind,
      mimeType: projectAttachments.mimeType,
      sizeBytes: projectAttachments.sizeBytes,
      createdAt: projectAttachments.createdAt,
    })
    .from(projectAttachments)
    .where(eq(projectAttachments.projectId, projectId));
  rawAttachmentRows.sort(
    (a, b) =>
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
  const projectAttachmentMetas = rawAttachmentRows.map((r) => ({
    id: r.id,
    filename: r.filename,
    kind: r.kind,
    mimeType: r.mimeType,
    sizeBytes: r.sizeBytes,
  }));

  let featureBoundaries: {
    feature_key: string;
    constraints: string[];
    non_goals: string[];
  } | null = null;
  if (!isSystemFoundationFeatureKey(claimedMeta.featureKey)) {
    const featureBoundaryMap = await loadFeatureBoundariesMapTx(db, projectId);
    const matched = featureBoundaryMap.get(claimedMeta.featureKey);
    if (
      matched &&
      (matched.constraints.length > 0 || matched.nonGoals.length > 0)
    ) {
      featureBoundaries = {
        feature_key: claimedMeta.featureKey,
        constraints: matched.constraints,
        non_goals: matched.nonGoals,
      };
    }
  }

  const authPolicy = await resolveProjectAuthPolicyFromProject(claimedProject);
  const authContract =
    authPolicy.enforced &&
    isAuthRelatedTask({
      featureKey: claimedMeta.featureKey,
      title: claimedMeta.title,
      description: claimedMeta.description,
    })
      ? buildTaskAuthContract(authPolicy)
      : null;

  return {
    ok: true as const,
    project: claimedProject,
    task: txResult.task,
    isFirstTask,
    context: {
      techStack: prdMap.get("tech_stack") ?? "",
      requirements: (prdMap.get("requirements") ?? "").slice(0, 2000),
      coreFeaturesExcerpt: (prdMap.get("core_features") ?? "").slice(0, 2000),
      architectureExcerpt: (prdMap.get("architecture") ?? "").slice(0, 2000),
      databaseSchemaExcerpt: (prdMap.get("database_schema") ?? "").slice(0, 2000),
      templateRepoUrl,
      design: designContext,
      designFoundation: designFoundationContext,
      deletedDesignPageWarning,
      projectAttachments: projectAttachmentMetas,
      featureBoundaries,
      authContract,
    },
  };
}

export async function completeTaskTx(params: {
  userId: string;
  projectId: string;
  taskKey: string;
  summary: string;
  filesChanged: string[];
}) {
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
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    if (
      !stageAtLeast(project.stage, "tasks") ||
      (project.stage === "tasks" && project.executionApprovedAt === null)
    ) {
      return { ok: false as const, code: "FORBIDDEN_STAGE" as const };
    }

    const lockedTask = await tx.execute<{
      id: string;
      key: string;
      status: string;
      design_page_key: string | null;
      design_version: number | null;
      design_stale: boolean;
    }>(sql`
      SELECT id, key, status, design_page_key, design_version, design_stale
      FROM tasks
      WHERE project_id = ${params.projectId} AND key = ${params.taskKey}
      LIMIT 1
      FOR UPDATE
    `);

    const existingTask = lockedTask.rows[0];
    if (!existingTask) {
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    if (existingTask.status !== "in_progress") {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        currentStatus: existingTask.status,
      };
    }

    let nextDesignStale = Boolean(existingTask.design_stale);
    if (existingTask.design_page_key) {
      const [linkedPage] = await tx
        .select({ version: designPages.version })
        .from(designPages)
        .where(
          and(
            eq(designPages.projectId, params.projectId),
            eq(designPages.key, existingTask.design_page_key),
          ),
        )
        .limit(1);
      if (
        linkedPage &&
        linkedPage.version > (existingTask.design_version ?? 0)
      ) {
        nextDesignStale = true;
      }
    }

    const now = new Date();
    const [updated] = await tx
      .update(tasks)
      .set({
        status: "done",
        completedAt: now,
        resultSummary: params.summary,
        filesChanged: params.filesChanged,
        failReason: null,
        designStale: nextDesignStale,
      })
      .where(
        and(
          eq(tasks.projectId, params.projectId),
          eq(tasks.key, params.taskKey),
        ),
      )
      .returning();

    if (!updated) {
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    const { allDone, nextStage } = await syncProjectStageFromTasksTx(
      tx,
      params.projectId,
      project.stage,
      now,
      { executionApproved: Boolean(project.executionApprovedAt) },
    );

    await recordEventInTx(tx, params.projectId, "task.completed", {
      key: updated.key,
      allDone,
    });

    return {
      ok: true as const,
      project: {
        ...project,
        stage: nextStage,
        updatedAt: now,
      },
      task: updated,
      allDone,
    };
  });
}

export async function failTaskTx(params: {
  userId: string;
  projectId: string;
  taskKey: string;
  reason: string;
  retryable: boolean;
}) {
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
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    if (
      !stageAtLeast(project.stage, "tasks") ||
      (project.stage === "tasks" && project.executionApprovedAt === null)
    ) {
      return { ok: false as const, code: "FORBIDDEN_STAGE" as const };
    }

    const lockedTask = await tx.execute<{
      id: string;
      key: string;
      status: string;
    }>(sql`
      SELECT id, key, status
      FROM tasks
      WHERE project_id = ${params.projectId} AND key = ${params.taskKey}
      LIMIT 1
      FOR UPDATE
    `);

    const existingTask = lockedTask.rows[0];
    if (!existingTask) {
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    if (existingTask.status !== "in_progress") {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        currentStatus: existingTask.status,
      };
    }

    const now = new Date();
    const [updated] = await tx
      .update(tasks)
      .set({
        status: "failed",
        failReason: params.reason,
        retryable: params.retryable,
        completedAt: null,
        claimedAt: null,
        resultSummary: null,
        filesChanged: [],
      })
      .where(
        and(
          eq(tasks.projectId, params.projectId),
          eq(tasks.key, params.taskKey),
        ),
      )
      .returning();

    if (!updated) {
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    const { nextStage } = await syncProjectStageFromTasksTx(
      tx,
      params.projectId,
      project.stage,
      now,
      { executionApproved: Boolean(project.executionApprovedAt) },
    );

    await recordEventInTx(tx, params.projectId, "task.failed", {
      key: updated.key,
      retryable: params.retryable,
    });

    return {
      ok: true as const,
      project: {
        ...project,
        stage: nextStage,
        updatedAt: now,
      },
      task: updated,
    };
  });
}
