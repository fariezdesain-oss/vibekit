import { and, eq, inArray, sql } from "drizzle-orm";
import { deriveStageAfterTaskChange, stageAtLeast } from "@/core/state-machine";
import { validateSingleTaskDependencies } from "@/core/task-validator";
import { withTransaction } from "@/db/client";
import { recordEventInTx } from "@/db/repositories/events-repo";
import {
  cleanupDeletedTaskReferencesTx,
  loadValidFeatureMapTx,
  MAX_TASKS_PER_PROJECT,
  syncProjectStageFromTasksTx,
} from "@/db/repositories/tasks/shared";
import { designPages, projects, tasks } from "@/db/schema";
import { awaitForUpdate, isPgUniqueViolation } from "@/db/tx-helpers";
import {
  isSystemFoundationFeatureKey,
  SYSTEM_FOUNDATION_FEATURE_KEY,
  type ManualTaskPatchInput,
  type TaskItemInput,
  type TaskStatus,
} from "@/lib/schemas/task";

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

    const taskRows = await tx
      .select({ id: tasks.id, key: tasks.key })
      .from(tasks)
      .where(eq(tasks.projectId, params.projectId));
    const pageRows = await tx
      .select({ key: designPages.key, version: designPages.version })
      .from(designPages)
      .where(eq(designPages.projectId, params.projectId));

    const taskByKey = new Map(taskRows.map((t) => [t.key, t.id]));
    const pageVerByKey = new Map(pageRows.map((p) => [p.key, p.version]));

    const validLinks: Array<{
      taskId: string;
      designPageKey: string;
      pageVersion: number;
    }> = [];
    const failed: Array<{ task_key: string; design_page_key: string; reason: string }> = [];
    const seenTaskKeys = new Set<string>();

    for (const link of params.links) {
      if (seenTaskKeys.has(link.task_key)) {
        failed.push({
          ...link,
          reason: `Duplikat task_key "${link.task_key}" dalam satu permintaan.`,
        });
        continue;
      }
      seenTaskKeys.add(link.task_key);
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
      validLinks.push({
        taskId,
        designPageKey: link.design_page_key,
        pageVersion,
      });
    }

    if (validLinks.length === 1) {
      const link = validLinks[0]!;
      await tx
        .update(tasks)
        .set({
          designPageKey: link.designPageKey,
          designVersion: link.pageVersion,
          designStale: false,
        })
        .where(eq(tasks.id, link.taskId));
    } else if (validLinks.length > 1) {
      await tx
        .update(tasks)
        .set({
          designPageKey: sql<string>`CASE ${sql.join(
            validLinks.map((l) => sql`WHEN ${tasks.id} = ${l.taskId} THEN ${l.designPageKey}`),
            sql` `,
          )} ELSE ${tasks.designPageKey} END`,
          designVersion: sql<number>`CASE ${sql.join(
            validLinks.map((l) => sql`WHEN ${tasks.id} = ${l.taskId} THEN ${l.pageVersion}`),
            sql` `,
          )} ELSE ${tasks.designVersion} END`,
          designStale: false,
        })
        .where(
          inArray(
            tasks.id,
            validLinks.map((l) => l.taskId),
          ),
        );
    }

    const linkedCount = validLinks.length;

    if (linkedCount > 0) {
      await tx
        .update(projects)
        .set({ updatedAt: new Date() })
        .where(eq(projects.id, params.projectId));

      await recordEventInTx(tx, params.projectId, "tasks.design_linked", {
        linkedCount,
      });
    }

    return { ok: true as const, linkedCount, failed };
  });
}

export async function createManualTaskTx(params: {
  userId: string;
  projectId: string;
  item: Omit<TaskItemInput, "key"> & { key?: string };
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

    if (!stageAtLeast(project.stage, "prd")) {
      return {
        ok: false as const,
        code: "FORBIDDEN_STAGE" as const,
        message: "Task baru hanya dapat dibuat setelah project memasuki tahap PRD.",
      };
    }

    if (isSystemFoundationFeatureKey(params.item.feature_key)) {
      if (params.item.sub_feature_key) {
        return {
          ok: false as const,
          code: "VALIDATION_FAILED" as const,
          message: `Task fondasi ("${SYSTEM_FOUNDATION_FEATURE_KEY}") tidak memiliki sub-fitur; kosongkan sub_feature_key.`,
        };
      }
    } else {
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
      if (maxNum < 9999) {
        nextKey = `T-${String(maxNum + 1).padStart(3, "0")}`;
      } else {
        for (let n = 1; n <= 9999; n += 1) {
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

    const [created] = await tx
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
        outOfScope: params.item.out_of_scope ?? [],
        dependsOn: params.item.depends_on ?? [],
        status: "todo",
        position: nextPosition,
        designPageKey: params.item.design_page_key ?? null,
        designVersion,
      })
      .returning();

    const now = new Date();
    const nextStage = !stageAtLeast(project.stage, "tasks")
      ? "tasks"
      : deriveStageAfterTaskChange(project.stage, ["todo"], {
          executionApproved: Boolean(project.executionApprovedAt),
        });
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
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message: params.item.key
          ? `Key task "${params.item.key}" sudah digunakan.`
          : "Terjadi konflik key task. Coba lagi.",
      };
    }
    throw err;
  }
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
        { executionApproved: Boolean(project.executionApprovedAt) },
      );

      await recordEventInTx(tx, params.projectId, "tasks.bulk_status_changed", {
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
    if (params.patch.out_of_scope !== undefined)
      updateSet.outOfScope = params.patch.out_of_scope;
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

    const [updated] = await tx
      .update(tasks)
      .set(updateSet)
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
      { executionApproved: Boolean(project.executionApprovedAt) },
    );

    const isDefinitionUpdate =
      params.patch.title !== undefined ||
      params.patch.description !== undefined ||
      params.patch.acceptance_criteria !== undefined ||
      params.patch.out_of_scope !== undefined ||
      params.patch.depends_on !== undefined ||
      params.patch.phase !== undefined ||
      params.patch.priority !== undefined ||
      params.patch.design_page_key !== undefined;

    await recordEventInTx(
      tx,
      params.projectId,
      isDefinitionUpdate ? "task.updated" : "task.status_changed",
      {
        key: updated.key,
        status: updated.status,
      },
    );

    return { ok: true as const, task: updated };
    });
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
      { executionApproved: Boolean(project.executionApprovedAt) },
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
    if (deletedKeys.length > 0) {
      await cleanupDeletedTaskReferencesTx(tx, params.projectId, deletedKeys);

      await syncProjectStageFromTasksTx(
        tx,
        params.projectId,
        project.stage,
        new Date(),
        { executionApproved: Boolean(project.executionApprovedAt) },
      );

      await recordEventInTx(tx, params.projectId, "tasks.bulk_deleted", {
        keys: deletedKeys,
        count: deletedKeys.length,
      });
    }

    return { ok: true as const, deletedCount: deletedKeys.length };
  });
}
