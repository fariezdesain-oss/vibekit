import { and, asc, count, eq, inArray, sql } from "drizzle-orm";
import {
  findUnlinkedDesignPages,
  resolveDesignPagePlatform,
} from "@/core/design-state";
import {
  deriveStageAfterTaskChange,
  stageAtLeast,
  type ProjectStage,
} from "@/core/state-machine";
import {
  MAX_RETRYABLE_ATTEMPTS,
  pickNextEligibleTask,
  STALE_CLAIM_MS,
} from "@/core/task-picker";
import {
  removeDeletedKeysFromDependsOn,
  validateSingleTaskDependencies,
  validateTasksBatch,
} from "@/core/task-validator";
import { getDb, withTransaction, type DbTransaction } from "@/db/client";
import { awaitForUpdate, isPgUniqueViolation } from "@/db/tx-helpers";
import { resolveDesignFoundationBySlug } from "@/db/repositories/design-foundations-repo";
import {
  deleteTaskEventsInTx,
  recordEventInTx,
} from "@/db/repositories/events-repo";
import { DEFAULT_STARTER_TEMPLATES } from "@/db/repositories/templates-repo";
import {
  designPages,
  designProjects,
  designReferences,
  features,
  prdSections,
  projects,
  tasks,
  templates,
} from "@/db/schema";
import { buildResolvedDesignArtifacts } from "@/design/resolved-artifacts";
import type { FeaturePriority } from "@/lib/schemas/structure";
import type {
  ManualTaskPatchInput,
  TaskItemInput,
  TaskStatus,
} from "@/lib/schemas/task";

export const MAX_TASKS_PER_PROJECT = 500;

export interface TaskCounts {
  todo: number;
  in_progress: number;
  done: number;
  failed: number;
}

export async function syncProjectStageFromTasksTx(
  tx: DbTransaction,
  projectId: string,
  currentStage: ProjectStage,
  now: Date,
): Promise<{ nextStage: ProjectStage; allDone: boolean }> {
  const remaining = await tx
    .select({ status: tasks.status })
    .from(tasks)
    .where(eq(tasks.projectId, projectId));

  const allDone =
    remaining.length > 0 && remaining.every((t) => t.status === "done");
  const nextStage = deriveStageAfterTaskChange(
    currentStage,
    remaining.map((r) => r.status),
  );

  await tx
    .update(projects)
    .set({ stage: nextStage, updatedAt: now })
    .where(eq(projects.id, projectId));

  return { nextStage, allDone };
}

/**
 * Removes deleted task keys from remaining tasks' `dependsOn` arrays and deletes their task event history.
 */
export async function cleanupDeletedTaskReferencesTx(
  tx: DbTransaction,
  projectId: string,
  deletedTaskKeys: readonly string[],
): Promise<void> {
  if (deletedTaskKeys.length === 0) return;

  const deletedSet = new Set(deletedTaskKeys);
  const remainingTasks = await tx
    .select({ id: tasks.id, dependsOn: tasks.dependsOn })
    .from(tasks)
    .where(eq(tasks.projectId, projectId));

  for (const row of remainingTasks) {
    if (!row.dependsOn.some((depKey) => deletedSet.has(depKey))) {
      continue;
    }
    await tx
      .update(tasks)
      .set({
        dependsOn: removeDeletedKeysFromDependsOn(row.dependsOn, deletedSet),
      })
      .where(eq(tasks.id, row.id));
  }

  await deleteTaskEventsInTx(tx, projectId, deletedTaskKeys);
}

export async function listTaskFeatureKeys(
  projectId: string,
): Promise<string[]> {
  const rows = await getDb()
    .selectDistinct({ featureKey: tasks.featureKey })
    .from(tasks)
    .where(eq(tasks.projectId, projectId));
  return rows.map((r) => r.featureKey);
}

export async function getTaskCountsMap(
  projectIds: string[],
): Promise<Map<string, TaskCounts>> {
  const result = new Map<string, TaskCounts>();
  if (projectIds.length === 0) return result;

  const rows = await getDb()
    .select({
      projectId: tasks.projectId,
      status: tasks.status,
      total: count(),
    })
    .from(tasks)
    .where(inArray(tasks.projectId, projectIds))
    .groupBy(tasks.projectId, tasks.status);

  for (const row of rows) {
    const entry = result.get(row.projectId) ?? {
      todo: 0,
      in_progress: 0,
      done: 0,
      failed: 0,
    };
    entry[row.status] = Number(row.total);
    result.set(row.projectId, entry);
  }
  return result;
}

export async function listTasksForProject(
  userId: string,
  projectId: string,
  statusFilter?: TaskStatus,
) {
  const [project] = await getDb()
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .limit(1);

  if (!project) {
    return null;
  }

  const allTasks = await getDb()
    .select()
    .from(tasks)
    .where(eq(tasks.projectId, projectId))
    .orderBy(
      asc(tasks.phase),
      sql`CASE ${tasks.priority} WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END DESC`,
      asc(tasks.position),
      asc(tasks.key),
    );

  const counts: TaskCounts = { todo: 0, in_progress: 0, done: 0, failed: 0 };
  for (const t of allTasks) {
    counts[t.status] += 1;
  }

  const filtered = statusFilter
    ? allTasks.filter((t) => t.status === statusFilter)
    : allTasks;

  return { project, tasks: filtered, allTasks, counts };
}

async function loadValidFeatureMapTx(tx: DbTransaction, projectId: string) {
  const featureRows = await tx
    .select({
      id: features.id,
      parentId: features.parentId,
      key: features.key,
    })
    .from(features)
    .where(eq(features.projectId, projectId));

  const parentKeyById = new Map<string, string>();
  const validFeatures = new Map<string, Set<string>>();

  for (const row of featureRows) {
    if (row.parentId === null) {
      parentKeyById.set(row.id, row.key);
      validFeatures.set(row.key, new Set<string>());
    }
  }
  for (const row of featureRows) {
    if (row.parentId !== null) {
      const parentKey = parentKeyById.get(row.parentId);
      if (parentKey) {
        validFeatures.get(parentKey)?.add(row.key);
      }
    }
  }

  return validFeatures;
}

export async function createTasksTx(params: {
  userId: string;
  projectId: string;
  mode: "append" | "replace";
  items: TaskItemInput[];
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

    const validFeatures = await loadValidFeatureMapTx(tx, params.projectId);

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

    let inserted;
    try {
      inserted = await tx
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

    const now = new Date();
    if (!stageAtLeast(project.stage, "tasks")) {
      await tx
        .update(projects)
        .set({ stage: "tasks", updatedAt: now })
        .where(eq(projects.id, params.projectId));
    } else {
      await syncProjectStageFromTasksTx(
        tx,
        params.projectId,
        project.stage,
        now,
      );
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
      project,
      tasks: inserted,
      unlinkedDesignPages,
    };
  });
}

export async function claimNextTaskTx(userId: string, projectId: string) {
  return withTransaction(async (tx) => {
    const [project] = await awaitForUpdate(
      tx
        .select()
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
        .limit(1),
    );

    if (!project) {
      return { ok: false as const, code: "NOT_FOUND" as const };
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
      depends_on: string[];
      status: TaskStatus;
      attempts: number;
      position: number;
      design_page_key: string | null;
    }>(sql`
      SELECT t.id, t.key, t.title, t.description, t.feature_key, t.sub_feature_key,
             t.phase, t.priority, t.acceptance_criteria, t.depends_on, t.status,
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
               t.key ASC
      LIMIT 1
      FOR UPDATE OF t SKIP LOCKED
    `);

    const claimedRow = lockedResult.rows[0];

    if (!claimedRow) {
      const [allRows, pageStatusRows] = await Promise.all([
        tx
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
          .where(eq(tasks.projectId, projectId)),
        tx
          .select({ key: designPages.key, status: designPages.status })
          .from(designPages)
          .where(eq(designPages.projectId, projectId)),
      ]);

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

    let designContext:
      | {
          platform: string;
          ui_style: string;
          design_md: string;
          css_variables: string;
          page: {
            key: string;
            title: string;
            route: string;
            sections: string[];
            states: string[];
            version: number;
            html?: string;
            html_omitted?: boolean;
          };
        }
      | undefined;
    let deletedDesignPageWarning = false;
    let claimedDesignVersion: number | null = null;

    if (claimedRow.design_page_key) {
      const [designProj] = await tx
        .select()
        .from(designProjects)
        .where(eq(designProjects.projectId, projectId))
        .limit(1);
      const allDesignPages = await tx
        .select()
        .from(designPages)
        .where(eq(designPages.projectId, projectId))
        .orderBy(asc(designPages.position));
      const matchedPage = allDesignPages.find(
        (p) => p.key === claimedRow.design_page_key,
      );

      if (!matchedPage || !designProj) {
        deletedDesignPageWarning = true;
      } else {
        claimedDesignVersion = matchedPage.version;
        const foundation = designProj.foundationSlug
          ? await resolveDesignFoundationBySlug(
              designProj.foundationSlug,
              tx,
            )
          : null;
        if (!designProj.foundationSlug || foundation) {
          const [featureRows, refRows] = await Promise.all([
            tx
              .select({ title: features.title })
              .from(features)
              .where(eq(features.projectId, projectId)),
            tx
              .select({
                filename: designReferences.filename,
                kind: designReferences.kind,
                mimeType: designReferences.mimeType,
                sizeBytes: designReferences.sizeBytes,
              })
              .from(designReferences)
              .where(eq(designReferences.projectId, projectId)),
          ]);
          const artifacts = buildResolvedDesignArtifacts({
            projectTitle: project.title,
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
          const effectivePagePlatform = resolveDesignPagePlatform(
            matchedPage.platform,
            designProj.platform,
          );
          const rawHtml = matchedPage.html ?? "";
          const htmlBytes = Buffer.byteLength(rawHtml, "utf8");
          const omitHtml = htmlBytes > 40_960;
          designContext = {
            platform: effectivePagePlatform,
            ui_style: designProj.uiStyle,
            design_md: artifacts.designMd,
            css_variables: artifacts.cssVariables,
            page: {
              key: matchedPage.key,
              title: matchedPage.title,
              route: matchedPage.route,
              sections: matchedPage.sections,
              states: matchedPage.states,
              version: matchedPage.version,
              ...(omitHtml ? { html_omitted: true } : { html: rawHtml }),
            },
          };
        }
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

    const prdRows = await tx
      .select({ section: prdSections.section, content: prdSections.content })
      .from(prdSections)
      .where(eq(prdSections.projectId, projectId));
    const prdMap = new Map(prdRows.map((r) => [r.section, r.content]));

    let templateRepoUrl: string | undefined;
    if (project.templateSlug) {
      const [tpl] = await tx
        .select({ repoUrl: templates.repoUrl })
        .from(templates)
        .where(eq(templates.slug, project.templateSlug))
        .limit(1);
      templateRepoUrl =
        tpl?.repoUrl ??
        DEFAULT_STARTER_TEMPLATES.find((t) => t.slug === project.templateSlug)
          ?.repoUrl;
    }

    const [progressCounts] = await tx
      .select({
        totalDone: sql<number>`count(*) filter (where ${tasks.status} = 'done')`,
        totalInProgress: sql<number>`count(*) filter (where ${tasks.status} = 'in_progress')`,
      })
      .from(tasks)
      .where(eq(tasks.projectId, projectId));

    const isFirstTask =
      Number(progressCounts?.totalDone ?? 0) === 0 &&
      Number(progressCounts?.totalInProgress ?? 0) <= 1 &&
      updatedTask.attempts === 1;

    return {
      ok: true as const,
      project,
      task: updatedTask,
      isFirstTask,
      context: {
        techStack: prdMap.get("tech_stack") ?? "",
        requirements: (prdMap.get("requirements") ?? "").slice(0, 2000),
        coreFeaturesExcerpt: (prdMap.get("core_features") ?? "").slice(0, 2000),
        architectureExcerpt: (prdMap.get("architecture") ?? "").slice(0, 2000),
        databaseSchemaExcerpt: (prdMap.get("database_schema") ?? "").slice(
          0,
          2000,
        ),
        templateRepoUrl,
        design: designContext,
        deletedDesignPageWarning,
      },
    };
  });
}

export async function linkTasksToDesignTx(params: {
  userId: string;
  projectId: string;
  links: Array<{ task_key: string; design_page_key: string }>;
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
    if (!project) return { ok: false as const, code: "NOT_FOUND" as const };

    const [taskRows, pageRows] = await Promise.all([
      tx
        .select({ id: tasks.id, key: tasks.key })
        .from(tasks)
        .where(eq(tasks.projectId, params.projectId)),
      tx
        .select({ key: designPages.key, version: designPages.version })
        .from(designPages)
        .where(eq(designPages.projectId, params.projectId)),
    ]);

    const taskByKey = new Map(taskRows.map((t) => [t.key, t.id]));
    const pageVerByKey = new Map(pageRows.map((p) => [p.key, p.version]));

    let linkedCount = 0;
    const failed: Array<{ task_key: string; design_page_key: string; reason: string }> = [];

    for (const link of params.links) {
      const taskId = taskByKey.get(link.task_key);
      const pageVersion = pageVerByKey.get(link.design_page_key);
      if (!taskId) {
        failed.push({ ...link, reason: `Task "${link.task_key}" tidak ditemukan.` });
        continue;
      }
      if (pageVersion === undefined) {
        failed.push({
          ...link,
          reason: `Halaman desain "${link.design_page_key}" tidak ditemukan.`,
        });
        continue;
      }
      await tx
        .update(tasks)
        .set({
          designPageKey: link.design_page_key,
          designVersion: pageVersion,
          designStale: false,
        })
        .where(eq(tasks.id, taskId));
      linkedCount += 1;
    }

    if (linkedCount > 0) {
      await recordEventInTx(tx, params.projectId, "tasks.design_linked", {
        linkedCount,
      });
    }

    return { ok: true as const, linkedCount, failed };
  });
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

    let nextDesignStale = false;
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

    const { allDone } = await syncProjectStageFromTasksTx(
      tx,
      params.projectId,
      project.stage,
      now,
    );

    await recordEventInTx(tx, params.projectId, "task.completed", {
      key: updated.key,
      allDone,
    });

    return { ok: true as const, project, task: updated, allDone };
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

    await syncProjectStageFromTasksTx(
      tx,
      params.projectId,
      project.stage,
      now,
    );

    await recordEventInTx(tx, params.projectId, "task.failed", {
      key: updated.key,
      retryable: params.retryable,
    });

    return { ok: true as const, project, task: updated };
  });
}

export async function createManualTaskTx(params: {
  userId: string;
  projectId: string;
  item: Omit<TaskItemInput, "key"> & { key?: string };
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

    const validFeatures = await loadValidFeatureMapTx(tx, params.projectId);
    const validSubFeatures = validFeatures.get(params.item.feature_key);
    if (!validSubFeatures) {
      return {
        ok: false as const,
        code: "VALIDATION_FAILED" as const,
        message: `feature_key "${params.item.feature_key}" tidak ada di structure project.`,
      };
    }
    if (
      params.item.sub_feature_key &&
      !validSubFeatures.has(params.item.sub_feature_key)
    ) {
      return {
        ok: false as const,
        code: "VALIDATION_FAILED" as const,
        message: `sub_feature_key "${params.item.sub_feature_key}" tidak ada di bawah fitur "${params.item.feature_key}".`,
      };
    }

    let designVersion: number | null = null;
    if (params.item.design_page_key) {
      const [linkedPage] = await tx
        .select({ version: designPages.version })
        .from(designPages)
        .where(
          and(
            eq(designPages.projectId, params.projectId),
            eq(designPages.key, params.item.design_page_key),
          ),
        )
        .limit(1);

      if (!linkedPage) {
        return {
          ok: false as const,
          code: "VALIDATION_FAILED" as const,
          message: `design_page_key "${params.item.design_page_key}" tidak ditemukan di DesignKit.`,
        };
      }
      designVersion = linkedPage.version;
    }

    const existing = await tx
      .select({
        key: tasks.key,
        position: tasks.position,
        dependsOn: tasks.dependsOn,
      })
      .from(tasks)
      .where(eq(tasks.projectId, params.projectId));

    if (existing.length >= MAX_TASKS_PER_PROJECT) {
      return {
        ok: false as const,
        code: "QUOTA_EXCEEDED" as const,
        message: `Maksimal ${MAX_TASKS_PER_PROJECT} task per project.`,
      };
    }

    let nextKey = params.item.key;
    if (!nextKey) {
      const existingKeys = new Set(existing.map((row) => row.key));
      let maxNum = 0;
      for (const row of existing) {
        const num = Number.parseInt(row.key.replace(/^T-/, ""), 10);
        if (!Number.isNaN(num)) maxNum = Math.max(maxNum, num);
      }
      if (maxNum < 999) {
        nextKey = `T-${String(maxNum + 1).padStart(3, "0")}`;
      } else {
        for (let n = 1; n <= 999; n += 1) {
          const candidate = `T-${String(n).padStart(3, "0")}`;
          if (!existingKeys.has(candidate)) {
            nextKey = candidate;
            break;
          }
        }
        if (!nextKey) {
          return {
            ok: false as const,
            code: "QUOTA_EXCEEDED" as const,
            message: `Maksimal ${MAX_TASKS_PER_PROJECT} task per project.`,
          };
        }
      }
    } else if (existing.some((row) => row.key === nextKey)) {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message: `Key task "${nextKey}" sudah digunakan.`,
      };
    }

    if (params.item.depends_on && params.item.depends_on.length > 0) {
      const depCheck = validateSingleTaskDependencies(
        nextKey,
        params.item.depends_on,
        existing,
      );
      if (!depCheck.valid) {
        return {
          ok: false as const,
          code: "VALIDATION_FAILED" as const,
          message: depCheck.message,
        };
      }
    }

    const nextPosition =
      existing.reduce((max, r) => Math.max(max, r.position), -1) + 1;

    let created;
    try {
      const [insertedRow] = await tx
        .insert(tasks)
        .values({
          projectId: params.projectId,
          key: nextKey,
          title: params.item.title,
          description: params.item.description,
          featureKey: params.item.feature_key,
          subFeatureKey: params.item.sub_feature_key ?? null,
          phase: params.item.phase,
          priority: params.item.priority,
          acceptanceCriteria: params.item.acceptance_criteria,
          dependsOn: params.item.depends_on ?? [],
          status: "todo",
          position: nextPosition,
          designPageKey: params.item.design_page_key ?? null,
          designVersion,
        })
        .returning();
      created = insertedRow;
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        return {
          ok: false as const,
          code: "CONFLICT" as const,
          message: `Key task "${nextKey}" sudah digunakan.`,
        };
      }
      throw err;
    }

    const now = new Date();
    const nextStage = !stageAtLeast(project.stage, "tasks")
      ? "tasks"
      : deriveStageAfterTaskChange(project.stage, ["todo"]);
    await tx
      .update(projects)
      .set({ stage: nextStage, updatedAt: now })
      .where(eq(projects.id, params.projectId));

    await recordEventInTx(tx, params.projectId, "tasks.created", {
      count: 1,
      key: created.key,
    });

    return { ok: true as const, task: created };
  });
}

export async function bulkUpdateTaskStatusTx(params: {
  userId: string;
  projectId: string;
  keys: string[];
  status: TaskStatus;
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

    const now = new Date();
    const updateFields: Partial<typeof tasks.$inferInsert> = {
      status: params.status,
      completedAt: params.status === "done" ? now : null,
      claimedAt: params.status === "in_progress" ? now : null,
    };
    if (params.status === "todo" || params.status === "done") {
      updateFields.failReason = null;
    }
    if (params.status === "done") {
      updateFields.designStale = false;
      updateFields.designVersion = sql<number | null>`CASE
        WHEN ${tasks.designPageKey} IS NOT NULL THEN COALESCE(
          (SELECT dp.version FROM design_pages dp WHERE dp.project_id = ${tasks.projectId} AND dp.key = ${tasks.designPageKey}),
          ${tasks.designVersion}
        )
        ELSE ${tasks.designVersion}
      END` as unknown as number | null;
    }
    if (params.status === "todo") {
      updateFields.attempts = 0;
    }

    const updated = await tx
      .update(tasks)
      .set(updateFields)
      .where(
        and(
          eq(tasks.projectId, params.projectId),
          inArray(tasks.key, params.keys),
        ),
      )
      .returning({ key: tasks.key });

    if (updated.length > 0) {
      await syncProjectStageFromTasksTx(
        tx,
        params.projectId,
        project.stage,
        now,
      );

      await recordEventInTx(tx, params.projectId, "tasks.bulk_updated", {
        keys: updated.map((u) => u.key),
        status: params.status,
      });
    }

    return { ok: true as const, updatedCount: updated.length };
  });
}

export async function updateManualTaskTx(params: {
  userId: string;
  projectId: string;
  taskKey: string;
  patch: ManualTaskPatchInput;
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

    if (params.patch.depends_on) {
      const allRows = await tx
        .select({ key: tasks.key, dependsOn: tasks.dependsOn })
        .from(tasks)
        .where(eq(tasks.projectId, params.projectId));

      const depCheck = validateSingleTaskDependencies(
        params.taskKey,
        params.patch.depends_on,
        allRows,
      );
      if (!depCheck.valid) {
        return {
          ok: false as const,
          code: "VALIDATION_FAILED" as const,
          message: depCheck.message,
        };
      }
    }

    const now = new Date();
    const updateSet: Partial<typeof tasks.$inferInsert> = {};
    if (params.patch.title !== undefined) updateSet.title = params.patch.title;
    if (params.patch.description !== undefined)
      updateSet.description = params.patch.description;
    if (params.patch.phase !== undefined) updateSet.phase = params.patch.phase;
    if (params.patch.priority !== undefined)
      updateSet.priority = params.patch.priority;
    if (params.patch.acceptance_criteria !== undefined)
      updateSet.acceptanceCriteria = params.patch.acceptance_criteria;
    if (params.patch.depends_on !== undefined)
      updateSet.dependsOn = params.patch.depends_on;
    if (params.patch.retryable !== undefined)
      updateSet.retryable = params.patch.retryable;
    const syncDesignVersion =
      params.patch.design_page_key === undefined &&
      (params.patch.design_stale === false ||
        (params.patch.status === "done" && params.patch.design_stale !== true));

    if (params.patch.design_stale !== undefined) {
      updateSet.designStale = params.patch.design_stale;
    }

    const findDesignPageVersion = async (pageKey: string) => {
      const [linkedPage] = await tx
        .select({ version: designPages.version })
        .from(designPages)
        .where(
          and(
            eq(designPages.projectId, params.projectId),
            eq(designPages.key, pageKey),
          ),
        )
        .limit(1);
      return linkedPage?.version ?? null;
    };

    if (params.patch.design_page_key !== undefined) {
      if (params.patch.design_page_key === null) {
        updateSet.designPageKey = null;
        updateSet.designVersion = null;
        updateSet.designStale = false;
      } else {
        const linkedVersion = await findDesignPageVersion(
          params.patch.design_page_key,
        );
        if (linkedVersion === null) {
          return {
            ok: false as const,
            code: "VALIDATION_FAILED" as const,
            message: `design_page_key "${params.patch.design_page_key}" tidak ditemukan di DesignKit.`,
          };
        }

        updateSet.designPageKey = params.patch.design_page_key;
        updateSet.designVersion = linkedVersion;
        updateSet.designStale = false;
      }
    }

    if (syncDesignVersion) {
      const [existingTask] = await tx
        .select({ designPageKey: tasks.designPageKey })
        .from(tasks)
        .where(
          and(
            eq(tasks.projectId, params.projectId),
            eq(tasks.key, params.taskKey),
          ),
        )
        .limit(1);

      if (!existingTask) {
        return { ok: false as const, code: "NOT_FOUND" as const };
      }

      if (existingTask.designPageKey) {
        const linkedVersion = await findDesignPageVersion(
          existingTask.designPageKey,
        );
        if (linkedVersion !== null) {
          updateSet.designVersion = linkedVersion;
        }
      }
    }
    if (params.patch.status !== undefined) {
      updateSet.status = params.patch.status;
      updateSet.completedAt = params.patch.status === "done" ? now : null;
      if (params.patch.status === "in_progress") updateSet.claimedAt = now;
      if (params.patch.status === "done") {
        updateSet.failReason = null;
        if (params.patch.design_stale === undefined) {
          updateSet.designStale = false;
        }
      }
      if (params.patch.status === "failed") {
        updateSet.claimedAt = null;
      }
      if (params.patch.status === "todo") {
        updateSet.claimedAt = null;
        updateSet.failReason = null;
        updateSet.attempts = 0;
      }
    }

    if (Object.keys(updateSet).length === 0) {
      return {
        ok: false as const,
        code: "VALIDATION_FAILED" as const,
        message: "Minimal satu field perubahan wajib diisi.",
      };
    }

    let updated;
    try {
      const [row] = await tx
        .update(tasks)
        .set(updateSet)
        .where(
          and(
            eq(tasks.projectId, params.projectId),
            eq(tasks.key, params.taskKey),
          ),
        )
        .returning();
      updated = row;
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        return {
          ok: false as const,
          code: "CONFLICT" as const,
          message: "Terjadi konflik pembaruan task. Coba lagi.",
        };
      }
      throw err;
    }

    if (!updated) {
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    await syncProjectStageFromTasksTx(
      tx,
      params.projectId,
      project.stage,
      now,
    );

    await recordEventInTx(tx, params.projectId, "task.updated", {
      key: updated.key,
      status: updated.status,
    });

    return { ok: true as const, task: updated };
  });
}

export async function deleteManualTaskTx(
  userId: string,
  projectId: string,
  taskKey: string,
) {
  return withTransaction(async (tx) => {
    const [project] = await awaitForUpdate(
      tx
        .select()
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
        .limit(1),
    );

    if (!project) {
      return null;
    }

    const [deleted] = await tx
      .delete(tasks)
      .where(and(eq(tasks.projectId, projectId), eq(tasks.key, taskKey)))
      .returning({ key: tasks.key });

    if (!deleted) {
      return null;
    }

    await cleanupDeletedTaskReferencesTx(tx, projectId, [deleted.key]);

    await syncProjectStageFromTasksTx(
      tx,
      projectId,
      project.stage,
      new Date(),
    );

    await recordEventInTx(tx, projectId, "task.deleted", { count: 1 });
    return deleted;
  });
}

export async function bulkDeleteTasksTx(params: {
  userId: string;
  projectId: string;
  keys: string[];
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

    const deleted = await tx
      .delete(tasks)
      .where(
        and(
          eq(tasks.projectId, params.projectId),
          inArray(tasks.key, params.keys),
        ),
      )
      .returning({ key: tasks.key });

    const deletedKeys = deleted.map((d) => d.key);
    await cleanupDeletedTaskReferencesTx(tx, params.projectId, deletedKeys);

    await syncProjectStageFromTasksTx(
      tx,
      params.projectId,
      project.stage,
      new Date(),
    );

    if (deletedKeys.length > 0) {
      await recordEventInTx(tx, params.projectId, "tasks.bulk_deleted", {
        count: deletedKeys.length,
      });
    }

    return { ok: true as const, deletedCount: deletedKeys.length };
  });
}

