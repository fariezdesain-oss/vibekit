import { and, asc, count, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import type { TaskCounts } from "@/db/repositories/tasks/shared";
import { projects, tasks } from "@/db/schema";
import type { TaskStatus } from "@/lib/schemas/task";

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
      sql`length(${tasks.key}) asc`,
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
