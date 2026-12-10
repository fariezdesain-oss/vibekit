import { and, asc, eq, gt, inArray, max, sql, type SQL } from "drizzle-orm";
import type { SyncEventWatermark } from "@/core/sync-state";
import { getDb, type DbTransaction } from "@/db/client";
import { events, projects } from "@/db/schema";

export const MAX_PROJECT_EVENTS = 30;

const SYNC_EVENT_TYPES = [
  "answers.submitted",
  "structure.saved",
  "prd.updated",
  "tasks.created",
  "tasks.bulk_updated",
  "task.updated",
  "task.deleted",
  "tasks.bulk_deleted",
  "design.plan_saved",
  "design.page_added",
  "design.pages_added",
  "design.page_saved",
] as const;

async function deleteEventsWhereInTx(
  tx: DbTransaction,
  condition: SQL | undefined,
): Promise<void> {
  if (!condition || typeof tx.delete !== "function") {
    return;
  }
  const deleteQuery = tx.delete(events);
  if (deleteQuery && typeof deleteQuery.where === "function") {
    await deleteQuery.where(condition);
  }
}

export async function recordEventInTx(
  tx: DbTransaction,
  projectId: string,
  type: string,
  payload: Record<string, unknown> = {},
) {
  const [inserted] = await tx
    .insert(events)
    .values({
      projectId,
      type,
      payload,
    })
    .returning({
      id: events.id,
      projectId: events.projectId,
      type: events.type,
      payload: events.payload,
      createdAt: events.createdAt,
    });

  const keepSyncTypes = sql.join(
    SYNC_EVENT_TYPES.map((eventType) => sql`${eventType}`),
    sql`, `,
  );

  await deleteEventsWhereInTx(
    tx,
    and(
      eq(events.projectId, projectId),
      sql`${events.id} NOT IN (
        SELECT id FROM (
          (SELECT id FROM events WHERE project_id = ${projectId} ORDER BY id DESC LIMIT ${MAX_PROJECT_EVENTS})
          UNION
          (SELECT MAX(id) AS id FROM events WHERE project_id = ${projectId} AND type IN (${keepSyncTypes}) GROUP BY type HAVING MAX(id) IS NOT NULL)
        ) AS keep_events
      )`,
    ),
  );

  return inserted;
}

const TASK_LIFECYCLE_EVENT_TYPES = [
  "task.claimed",
  "task.completed",
  "task.failed",
  "task.design_changed",
] as const;

export async function deleteTaskEventsInTx(
  tx: DbTransaction,
  projectId: string,
  taskKeys: readonly string[],
): Promise<void> {
  if (taskKeys.length === 0) return;
  const keyList = sql.join(
    taskKeys.map((key) => sql`${key}`),
    sql`, `,
  );
  await deleteEventsWhereInTx(
    tx,
    and(
      eq(events.projectId, projectId),
      inArray(events.type, [...TASK_LIFECYCLE_EVENT_TYPES]),
      sql`(${events.payload}->>'key' IN (${keyList}) OR (${events.type} = 'task.design_changed' AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(COALESCE(${events.payload}->'taskKeys', '[]'::jsonb)) AS tk(k) WHERE tk.k IN (${keyList}))))`,
    ),
  );
}

export async function deleteDesignEventsInTx(
  tx: DbTransaction,
  projectId: string,
  pageKeys?: readonly string[],
): Promise<void> {
  if (pageKeys !== undefined && pageKeys.length === 0) return;
  const designTypeCondition = sql`(${events.type} LIKE 'design.%' OR ${events.type} = 'task.design_changed')`;
  if (pageKeys === undefined) {
    await deleteEventsWhereInTx(
      tx,
      and(eq(events.projectId, projectId), designTypeCondition),
    );
    return;
  }
  await deleteEventsWhereInTx(
    tx,
    and(
      eq(events.projectId, projectId),
      designTypeCondition,
      sql`${events.payload}->>'pageKey' IN (${sql.join(
        pageKeys.map((key) => sql`${key}`),
        sql`, `,
      )})`,
    ),
  );
}

export async function deleteDesignCommentEventsInTx(
  tx: DbTransaction,
  projectId: string,
  commentId: string,
): Promise<void> {
  await deleteEventsWhereInTx(
    tx,
    and(
      eq(events.projectId, projectId),
      sql`${events.payload}->>'commentId' = ${commentId}`,
    ),
  );
}

export async function getProjectEventsAfter(
  userId: string,
  projectId: string,
  afterId: number = 0,
) {
  const rows = await getDb()
    .select({
      id: events.id,
      type: events.type,
      payload: events.payload,
      createdAt: events.createdAt,
    })
    .from(events)
    .innerJoin(projects, eq(events.projectId, projects.id))
    .where(
      and(
        eq(projects.id, projectId),
        eq(projects.userId, userId),
        gt(events.id, afterId),
      ),
    )
    .orderBy(asc(events.id))
    .limit(100);

  return rows;
}

export async function getLatestEventId(
  userId: string,
  projectId: string,
): Promise<number> {
  const [row] = await getDb()
    .select({ latestId: max(events.id) })
    .from(events)
    .innerJoin(projects, eq(events.projectId, projects.id))
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)));

  return Number(row?.latestId ?? 0);
}

export async function getLatestSyncEventIds(
  projectId: string,
): Promise<SyncEventWatermark> {
  const rows = await getDb()
    .select({
      type: events.type,
      latestId: max(events.id),
    })
    .from(events)
    .where(
      and(
        eq(events.projectId, projectId),
        inArray(events.type, [...SYNC_EVENT_TYPES]),
      ),
    )
    .groupBy(events.type);

  const byType = new Map(rows.map((r) => [r.type, Number(r.latestId ?? 0)]));
  const latestTasksMutationId = Math.max(
    byType.get("tasks.created") ?? 0,
    byType.get("tasks.bulk_updated") ?? 0,
    byType.get("task.updated") ?? 0,
    byType.get("task.deleted") ?? 0,
    byType.get("tasks.bulk_deleted") ?? 0,
  );
  const latestDesignMutationId = Math.max(
    byType.get("design.plan_saved") ?? 0,
    byType.get("design.page_added") ?? 0,
    byType.get("design.pages_added") ?? 0,
    byType.get("design.page_saved") ?? 0,
  );
  return {
    answersSubmittedId: byType.get("answers.submitted") ?? 0,
    structureSavedId: byType.get("structure.saved") ?? 0,
    prdUpdatedId: byType.get("prd.updated") ?? 0,
    tasksCreatedId: latestTasksMutationId,
    designUpdatedId: latestDesignMutationId,
  };
}

