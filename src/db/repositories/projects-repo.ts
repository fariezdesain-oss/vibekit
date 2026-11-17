import { and, count, desc, eq } from "drizzle-orm";
import { deriveProjectTitle, type ProjectStage } from "@/core/state-machine";
import {
  normalizePlatforms,
  type StorageMode,
  type TargetPlatform,
} from "@/core/templates";
import { getDb, withTransaction } from "@/db/client";
import { recordEventInTx } from "@/db/repositories/events-repo";
import { projects } from "@/db/schema";
import type { ProjectApprovalGate } from "@/lib/schemas/project";

export const MAX_PROJECTS_PER_USER = 10;

export interface CreateProjectParams {
  userId: string;
  idea: string;
  title?: string;
  language?: "id" | "en";
  stage?: ProjectStage;
  platforms?: TargetPlatform[];
  storageMode?: StorageMode | null;
  templateSlug?: string | null;
}

export async function countUserProjects(userId: string): Promise<number> {
  const [row] = await getDb()
    .select({ total: count() })
    .from(projects)
    .where(eq(projects.userId, userId));
  return Number(row?.total ?? 0);
}

export async function createProjectTx(params: CreateProjectParams) {
  return withTransaction(async (tx) => {
    const [countRow] = await tx
      .select({ total: count() })
      .from(projects)
      .where(eq(projects.userId, params.userId));

    if (Number(countRow?.total ?? 0) >= MAX_PROJECTS_PER_USER) {
      return { ok: false as const, code: "QUOTA_EXCEEDED" as const };
    }

    const title = deriveProjectTitle(params.title, params.idea);
    const platforms = normalizePlatforms(params.platforms);
    const storageMode = params.storageMode ?? null;
    const [created] = await tx
      .insert(projects)
      .values({
        userId: params.userId,
        title,
        idea: params.idea,
        language: params.language ?? "id",
        stage: params.stage ?? "idea",
        platforms,
        storageMode,
        templateSlug: params.templateSlug ?? null,
      })
      .returning();

    await recordEventInTx(tx, created.id, "project.created", {
      stage: created.stage,
      title: created.title,
      platforms: created.platforms,
      storageMode: created.storageMode,
    });

    return { ok: true as const, project: created };
  });
}

export async function listProjectsForUser(userId: string, limit = 20) {
  return getDb()
    .select()
    .from(projects)
    .where(eq(projects.userId, userId))
    .orderBy(desc(projects.updatedAt))
    .limit(limit);
}

export async function getProjectForUser(userId: string, projectId: string) {
  const [project] = await getDb()
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .limit(1);

  return project ?? null;
}

export async function updateProjectTitleTx(
  userId: string,
  projectId: string,
  title: string,
) {
  return withTransaction(async (tx) => {
    const [updated] = await tx
      .update(projects)
      .set({ title, updatedAt: new Date() })
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
      .returning();

    if (!updated) {
      return null;
    }

    await recordEventInTx(tx, projectId, "project.renamed", { title });
    return updated;
  });
}

export async function deleteProjectForUser(userId: string, projectId: string) {
  const [deleted] = await getDb()
    .delete(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .returning({ id: projects.id });

  return deleted ?? null;
}

const GATE_EVENT_NAMES: Record<ProjectApprovalGate, string> = {
  structure: "structure.approved",
  prd: "prd.approved",
  execution: "tasks.execution_approved",
};

/**
 * Records explicit human confirmation for a project stage gate so MCP tools
 * can proceed past that review pause.
 */
export async function approveProjectGateTx(
  userId: string,
  projectId: string,
  gate: ProjectApprovalGate,
) {
  return withTransaction(async (tx) => {
    const [project] = await tx
      .select()
      .from(projects)
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
      .limit(1);

    if (!project) {
      return null;
    }

    const now = new Date();
    const patch: Partial<typeof projects.$inferInsert> = {
      updatedAt: now,
    };

    if (gate === "structure") {
      patch.structureApprovedAt = project.structureApprovedAt ?? now;
      if (
        project.stage === "idea" ||
        project.stage === "questions" ||
        project.stage === "structure"
      ) {
        patch.stage = "prd";
      }
    } else if (gate === "prd") {
      patch.structureApprovedAt = project.structureApprovedAt ?? now;
      patch.prdApprovedAt = project.prdApprovedAt ?? now;
    } else if (gate === "execution") {
      patch.structureApprovedAt = project.structureApprovedAt ?? now;
      patch.prdApprovedAt = project.prdApprovedAt ?? now;
      patch.executionApprovedAt = project.executionApprovedAt ?? now;
    }

    const [updated] = await tx
      .update(projects)
      .set(patch)
      .where(eq(projects.id, projectId))
      .returning();

    await recordEventInTx(tx, projectId, GATE_EVENT_NAMES[gate], {
      gate,
      stage: updated.stage,
    });

    return updated;
  });
}

