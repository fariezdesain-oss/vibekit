import { and, asc, count, eq, isNull } from "drizzle-orm";
import { getDb, withTransaction } from "@/db/client";
import { recordEventInTx } from "@/db/repositories/events-repo";
import { features, projects, tasks } from "@/db/schema";
import type { FeatureInput, FeaturePriority } from "@/lib/schemas/structure";

export interface FlatFeatureRow {
  id: string;
  parentId: string | null;
  key: string;
  title: string;
  description: string;
  phase: number;
  priority: FeaturePriority;
  position: number;
}

export interface FeatureTreeNode {
  key: string;
  title: string;
  description: string;
  phase: number;
  priority: FeaturePriority;
  sub_features: Array<{
    key: string;
    title: string;
    description: string;
  }>;
}

export function canReplaceStructureFromMcp(taskCount: number): boolean {
  return taskCount === 0;
}

export function buildStructureTree(rows: FlatFeatureRow[]): FeatureTreeNode[] {
  const parents = rows
    .filter((r) => r.parentId === null)
    .sort((a, b) => a.position - b.position);

  const childrenByParent = new Map<string, FlatFeatureRow[]>();
  for (const row of rows) {
    if (row.parentId !== null) {
      const bucket = childrenByParent.get(row.parentId) ?? [];
      bucket.push(row);
      childrenByParent.set(row.parentId, bucket);
    }
  }

  return parents.map((parent) => {
    const children = (childrenByParent.get(parent.id) ?? []).sort(
      (a, b) => a.position - b.position,
    );
    return {
      key: parent.key,
      title: parent.title,
      description: parent.description,
      phase: parent.phase,
      priority: parent.priority,
      sub_features: children.map((child) => ({
        key: child.key,
        title: child.title,
        description: child.description,
      })),
    };
  });
}

export async function listParentFeatureKeys(
  projectId: string,
): Promise<string[]> {
  const rows = await getDb()
    .select({ key: features.key })
    .from(features)
    .where(and(eq(features.projectId, projectId), isNull(features.parentId)))
    .orderBy(asc(features.position));

  return rows.map((r) => r.key);
}

export async function getProjectStructure(userId: string, projectId: string) {
  const [project] = await getDb()
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .limit(1);

  if (!project) {
    return null;
  }

  const rows = await getDb()
    .select({
      id: features.id,
      parentId: features.parentId,
      key: features.key,
      title: features.title,
      description: features.description,
      phase: features.phase,
      priority: features.priority,
      position: features.position,
    })
    .from(features)
    .where(eq(features.projectId, projectId))
    .orderBy(asc(features.position));

  return {
    project,
    summary: project.summary,
    features: buildStructureTree(rows),
  };
}

export async function replaceProjectStructureTx(params: {
  userId: string;
  projectId: string;
  summary?: string;
  features: FeatureInput[];
  source: "mcp" | "user";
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

    if (params.source === "mcp") {
      const [taskCountRow] = await tx
        .select({ total: count() })
        .from(tasks)
        .where(eq(tasks.projectId, params.projectId));
      if (!canReplaceStructureFromMcp(Number(taskCountRow?.total ?? 0))) {
        return { ok: false as const, code: "CONFLICT" as const };
      }
    }

    await tx.delete(features).where(eq(features.projectId, params.projectId));

    for (let fIdx = 0; fIdx < params.features.length; fIdx += 1) {
      const feature = params.features[fIdx]!;
      const [insertedParent] = await tx
        .insert(features)
        .values({
          projectId: params.projectId,
          parentId: null,
          key: feature.key,
          title: feature.title,
          description: feature.description,
          phase: feature.phase,
          priority: feature.priority,
          position: fIdx,
        })
        .returning({ id: features.id });

      if (feature.sub_features.length > 0) {
        await tx.insert(features).values(
          feature.sub_features.map((sub, sIdx) => ({
            projectId: params.projectId,
            parentId: insertedParent.id,
            key: sub.key,
            title: sub.title,
            description: sub.description,
            phase: feature.phase,
            priority: feature.priority,
            position: sIdx,
          })),
        );
      }
    }

    const nextStage =
      project.stage === "idea" ||
      project.stage === "questions" ||
      project.stage === "structure"
        ? "structure"
        : project.stage;

    const [updatedProject] = await tx
      .update(projects)
      .set({
        summary: params.summary ?? project.summary,
        stage: nextStage,
        updatedAt: new Date(),
      })
      .where(eq(projects.id, params.projectId))
      .returning();

    await recordEventInTx(tx, params.projectId, "structure.saved", {
      featureCount: params.features.length,
      source: params.source,
    });

    return {
      ok: true as const,
      project: updatedProject,
      featureCount: params.features.length,
    };
  });
}

