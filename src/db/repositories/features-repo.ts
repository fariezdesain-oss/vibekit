import { and, asc, count, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { diffRemovedStructureKeys } from "@/core/structure-validator";
import { getDb, withTransaction } from "@/db/client";
import { awaitForUpdate, isPgUniqueViolation } from "@/db/tx-helpers";
import { recordEventInTx } from "@/db/repositories/events-repo";
import {
  cleanupDeletedTaskReferencesTx,
  syncProjectStageFromTasksTx,
} from "@/db/repositories/tasks-repo";
import { designPages, features, projects, tasks } from "@/db/schema";
import type { DesignFeatureSummary } from "@/core/sync-state";
import type { FeatureInput, FeaturePriority } from "@/lib/schemas/structure";

export interface FlatFeatureRow {
  id: string;
  parentId: string | null;
  key: string;
  title: string;
  description: string;
  phase: number;
  priority: FeaturePriority;
  constraints: string[];
  nonGoals: string[];
  position: number;
}

export interface FeatureTreeNode {
  key: string;
  title: string;
  description: string;
  phase: number;
  priority: FeaturePriority;
  constraints: string[];
  non_goals: string[];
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
      constraints: parent.constraints ?? [],
      non_goals: parent.nonGoals ?? [],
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

/**
 * Lists top-level features with key, title, and phase for DesignKit coverage/sync checks.
 */
export async function listParentFeaturesWithMeta(
  projectId: string,
): Promise<DesignFeatureSummary[]> {
  return getDb()
    .select({
      key: features.key,
      title: features.title,
      phase: features.phase,
    })
    .from(features)
    .where(and(eq(features.projectId, projectId), isNull(features.parentId)))
    .orderBy(asc(features.position));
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
      constraints: features.constraints,
      nonGoals: features.nonGoals,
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
  try {
    return await withTransaction(async (tx) => {
    const [project] = await awaitForUpdate(
      tx
        .select()
        .from(projects)
        .where(
          and(
            eq(projects.id, params.projectId),
            eq(projects.userId, params.userId),
          ),
        )
        .limit(1),
    );

    if (!project) {
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    if (
      params.source === "user" &&
      (project.stage === "idea" ||
        (project.stage === "questions" && !project.answersSubmittedAt))
    ) {
      return {
        ok: false as const,
        code: "FORBIDDEN_STAGE" as const,
        message:
          "Struktur fitur hanya dapat disimpan setelah pertanyaan klarifikasi dijawab.",
      };
    }

    if (
      params.source === "mcp" &&
      !(
        (project.stage === "questions" && project.answersSubmittedAt !== null) ||
        project.stage === "structure" ||
        project.stage === "prd"
      )
    ) {
      return {
        ok: false as const,
        code: "FORBIDDEN_STAGE" as const,
        message:
          project.stage === "idea" ||
          (project.stage === "questions" && project.answersSubmittedAt === null)
            ? "Struktur fitur hanya dapat disimpan setelah pertanyaan klarifikasi dijawab."
            : `Struktur fitur tidak dapat ditimpa lewat MCP saat proyek berada di tahap "${project.stage}".`,
      };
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

    const existingFeatureRows = await tx
      .select({ id: features.id, parentId: features.parentId, key: features.key })
      .from(features)
      .where(eq(features.projectId, params.projectId));

    const { removedFeatureKeys, removedSubFeatureLinks } =
      diffRemovedStructureKeys(existingFeatureRows, params.features);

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
          constraints: feature.constraints ?? [],
          nonGoals: feature.non_goals ?? [],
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

    const now = new Date();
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
        updatedAt: now,
      })
      .where(eq(projects.id, params.projectId))
      .returning();

    let deletedTaskKeys: string[] = [];
    if (removedFeatureKeys.length > 0) {
      const deletedTasks = await tx
        .delete(tasks)
        .where(
          and(
            eq(tasks.projectId, params.projectId),
            inArray(tasks.featureKey, removedFeatureKeys),
          ),
        )
        .returning({ key: tasks.key });

      deletedTaskKeys = deletedTasks.map((t) => t.key);
      await cleanupDeletedTaskReferencesTx(
        tx,
        params.projectId,
        deletedTaskKeys,
      );

      const removedFeatureSet = new Set(removedFeatureKeys);
      const pageRows = await tx
        .select({ id: designPages.id, featureKeys: designPages.featureKeys })
        .from(designPages)
        .where(eq(designPages.projectId, params.projectId));

      const pageUpdates: Array<{ id: string; featureKeys: string[] }> = [];
      for (const pageRow of pageRows) {
        if (!pageRow.featureKeys.some((fk) => removedFeatureSet.has(fk))) {
          continue;
        }
        pageUpdates.push({
          id: pageRow.id,
          featureKeys: pageRow.featureKeys.filter(
            (fk) => !removedFeatureSet.has(fk),
          ),
        });
      }

      if (pageUpdates.length === 1) {
        await tx
          .update(designPages)
          .set({
            featureKeys: pageUpdates[0]!.featureKeys,
            updatedAt: now,
          })
          .where(eq(designPages.id, pageUpdates[0]!.id));
      } else if (pageUpdates.length > 1) {
        await tx
          .update(designPages)
          .set({
            featureKeys: sql<string[]>`CASE ${sql.join(
              pageUpdates.map(
                (p) => sql`WHEN ${designPages.id} = ${p.id} THEN ${JSON.stringify(p.featureKeys)}::jsonb`,
              ),
              sql` `,
            )} ELSE ${designPages.featureKeys} END`,
            updatedAt: now,
          })
          .where(
            inArray(
              designPages.id,
              pageUpdates.map((p) => p.id),
            ),
          );
      }

      if (deletedTaskKeys.length > 0) {
        const synced = await syncProjectStageFromTasksTx(
          tx,
          params.projectId,
          updatedProject.stage,
          now,
          { executionApproved: Boolean(project.executionApprovedAt) },
        );
        updatedProject.stage = synced.nextStage;
      }
    }

    if (removedSubFeatureLinks.length === 1) {
      const link = removedSubFeatureLinks[0]!;
      await tx
        .update(tasks)
        .set({ subFeatureKey: null })
        .where(
          and(
            eq(tasks.projectId, params.projectId),
            eq(tasks.featureKey, link.featureKey),
            eq(tasks.subFeatureKey, link.subFeatureKey),
          ),
        );
    } else if (removedSubFeatureLinks.length > 1) {
      await tx
        .update(tasks)
        .set({ subFeatureKey: null })
        .where(
          and(
            eq(tasks.projectId, params.projectId),
            or(
              ...removedSubFeatureLinks.map((link) =>
                and(
                  eq(tasks.featureKey, link.featureKey),
                  eq(tasks.subFeatureKey, link.subFeatureKey),
                ),
              ),
            ),
          ),
        );
    }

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
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      return { ok: false as const, code: "CONFLICT" as const };
    }
    throw err;
  }
}

