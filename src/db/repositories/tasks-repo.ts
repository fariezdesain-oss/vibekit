import { and, asc, count, eq, inArray, sql } from "drizzle-orm";
import {
  pickNextEligibleTask,
  STALE_CLAIM_MS,
  type TaskCandidate,
  type TaskPickResult,
} from "@/core/task-picker";
import { validateTasksBatch } from "@/core/task-validator";
import { getDb, withTransaction, type DbTransaction } from "@/db/client";
import { recordEventInTx } from "@/db/repositories/events-repo";
import { registerStructureTaskCountChecker } from "@/db/repositories/features-repo";
import {
  features,
  prdSections,
  projects,
  tasks,
  templates,
} from "@/db/schema";
import type { FeaturePriority } from "@/lib/schemas/structure";
import type { TaskItemInput, TaskStatus } from "@/lib/schemas/task";

export const MAX_TASKS_PER_PROJECT = 500;

export interface TaskCounts {
  todo: number;
  in_progress: number;
  done: number;
  failed: number;
}

registerStructureTaskCountChecker(async (tx: DbTransaction, projectId: string) => {
  const [row] = await tx
    .select({ total: count() })
    .from(tasks)
    .where(eq(tasks.projectId, projectId));
  return Number(row?.total ?? 0);
});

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
    .orderBy(asc(tasks.phase), asc(tasks.position), asc(tasks.key));

  const counts: TaskCounts = { todo: 0, in_progress: 0, done: 0, failed: 0 };
  for (const t of allTasks) {
    counts[t.status] += 1;
  }

  const filtered = statusFilter
    ? allTasks.filter((t) => t.status === statusFilter)
    : allTasks;

  return { project, tasks: filtered, allTasks, counts };
}

export async function createTasksTx(params: {
  userId: string;
  projectId: string;
  mode: "append" | "replace";
  items: TaskItemInput[];
}) {
  return withTransaction(async (tx) => {
    const [project] = await tx
      .select()
      .from(projects)
      .where(
        and(eq(projects.id, params.projectId), eq(projects.userId, params.userId)),
      )
      .limit(1);

    if (!project) {
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    const featureRows = await tx
      .select({
        id: features.id,
        parentId: features.parentId,
        key: features.key,
      })
      .from(features)
      .where(eq(features.projectId, params.projectId));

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

    let startPosition = 0;
    if (params.mode === "replace") {
      await tx.delete(tasks).where(eq(tasks.projectId, params.projectId));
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
          dependsOn: item.depends_on,
          status: "todo" as const,
          position: startPosition + idx,
        })),
      )
      .returning();

    const nextStage = project.stage === "prd" ? "tasks" : project.stage;
    await tx
      .update(projects)
      .set({ stage: nextStage, updatedAt: new Date() })
      .where(eq(projects.id, params.projectId));

    await recordEventInTx(tx, params.projectId, "tasks.created", {
      count: inserted.length,
      mode: params.mode,
    });

    return { ok: true as const, project, tasks: inserted };
  });
}

export async function claimNextTaskTx(userId: string, projectId: string) {
  return withTransaction(async (tx) => {
    const [project] = await tx
      .select()
      .from(projects)
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
      .limit(1);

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
    }>(sql`
      SELECT t.id, t.key, t.title, t.description, t.feature_key, t.sub_feature_key,
             t.phase, t.priority, t.acceptance_criteria, t.depends_on, t.status,
             t.attempts, t.position
      FROM tasks t
      WHERE t.project_id = ${projectId}
        AND (
          t.status = 'todo'
          OR (t.status = 'failed' AND t.retryable = true)
          OR (t.status = 'in_progress' AND (t.claimed_at IS NULL OR t.claimed_at < ${staleCutoff}))
        )
        AND NOT EXISTS (
          SELECT 1
          FROM jsonb_array_elements_text(t.depends_on) AS dep(dep_key)
          LEFT JOIN tasks dt ON dt.project_id = t.project_id AND dt.key = dep.dep_key
          WHERE dt.id IS NULL OR dt.status <> 'done'
        )
      ORDER BY t.phase ASC,
               CASE t.priority WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END DESC,
               t.position ASC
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
        })
        .from(tasks)
        .where(eq(tasks.projectId, projectId));

      const picked = pickNextEligibleTask(allRows, now);
      return {
        ok: true as const,
        project,
        task: null,
        reason: picked.task === null ? picked.reason : ("waiting_in_progress" as const),
      };
    }

    const [updatedTask] = await tx
      .update(tasks)
      .set({
        status: "in_progress",
        claimedAt: now,
        attempts: claimedRow.attempts + 1,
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
      templateRepoUrl = tpl?.repoUrl;
    }

    const [{ totalDone }] = await tx
      .select({ totalDone: count() })
      .from(tasks)
      .where(and(eq(tasks.projectId, projectId), eq(tasks.status, "done")));

    return {
      ok: true as const,
      project,
      task: updatedTask,
      isFirstTask: Number(totalDone ?? 0) === 0 && updatedTask.position === 0,
      context: {
        techStack: prdMap.get("tech_stack") ?? "",
        requirements: (prdMap.get("requirements") ?? "").slice(0, 2000),
        coreFeaturesExcerpt: (prdMap.get("core_features") ?? "").slice(0, 2000),
        templateRepoUrl,
      },
    };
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
    const [project] = await tx
      .select()
      .from(projects)
      .where(
        and(eq(projects.id, params.projectId), eq(projects.userId, params.userId)),
      )
      .limit(1);

    if (!project) {
      return { ok: false as const, code: "NOT_FOUND" as const };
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

    const remaining = await tx
      .select({ status: tasks.status })
      .from(tasks)
      .where(eq(tasks.projectId, params.projectId));

    const allDone =
      remaining.length > 0 && remaining.every((t) => t.status === "done");
    const nextStage = allDone ? "done" : project.stage;

    await tx
      .update(projects)
      .set({ stage: nextStage, updatedAt: now })
      .where(eq(projects.id, params.projectId));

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
    const [project] = await tx
      .select()
      .from(projects)
      .where(
        and(eq(projects.id, params.projectId), eq(projects.userId, params.userId)),
      )
      .limit(1);

    if (!project) {
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    const now = new Date();
    const [updated] = await tx
      .update(tasks)
      .set({
        status: "failed",
        failReason: params.reason,
        retryable: params.retryable,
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

    await tx
      .update(projects)
      .set({ updatedAt: now })
      .where(eq(projects.id, params.projectId));

    await recordEventInTx(tx, params.projectId, "task.failed", {
      key: updated.key,
      retryable: params.retryable,
    });

    return { ok: true as const, project, task: updated };
  });
}

/**
 * In-memory atomic lock simulator verifying the exact SKIP LOCKED claiming
 * invariant for concurrent callers when running unit/integration tests without a live DB.
 */
export async function simulateParallelClaims(
  candidates: TaskCandidate[],
  callerCount: number,
  now: Date = new Date(),
): Promise<TaskPickResult[]> {
  const state = candidates.map((c) => ({ ...c }));
  const lockedIds = new Set<string>();

  const attemptClaim = async (): Promise<TaskPickResult> => {
    await Promise.resolve();
    const unlocked = state.filter((t) => !lockedIds.has(t.id));
    const picked = pickNextEligibleTask(unlocked, now);
    if (!picked.task) {
      return picked;
    }
    lockedIds.add(picked.task.id);
    const target = state.find((t) => t.id === picked.task!.id);
    if (target) {
      target.status = "in_progress";
      target.claimedAt = now;
    }
    return { task: picked.task };
  };

  return Promise.all(Array.from({ length: callerCount }, () => attemptClaim()));
}

