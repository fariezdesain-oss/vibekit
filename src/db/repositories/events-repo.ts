import { and, asc, eq, gt, inArray, max } from "drizzle-orm";
import type { SyncEventWatermark } from "@/core/sync-state";
import { getDb, type DbTransaction } from "@/db/client";
import { events, projects } from "@/db/schema";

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
  return inserted;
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

const SYNC_EVENT_TYPES = [
  "answers.submitted",
  "structure.saved",
  "prd.updated",
  "tasks.created",
] as const;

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
  return {
    answersSubmittedId: byType.get("answers.submitted") ?? 0,
    structureSavedId: byType.get("structure.saved") ?? 0,
    prdUpdatedId: byType.get("prd.updated") ?? 0,
    tasksCreatedId: byType.get("tasks.created") ?? 0,
  };
}

