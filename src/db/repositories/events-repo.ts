import { and, asc, eq, gt } from "drizzle-orm";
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

