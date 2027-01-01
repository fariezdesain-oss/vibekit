import { and, desc, eq, inArray } from "drizzle-orm";
import { stageAtLeast } from "@/core/state-machine";
import {
  getDb,
  withTransaction,
  type AppDatabase,
  type DbTransaction,
} from "@/db/client";
import { awaitForUpdate, isPgUniqueViolation } from "@/db/tx-helpers";
import { recordEventInTx } from "@/db/repositories/events-repo";
import { prdRevisions, prdSections, projects } from "@/db/schema";
import {
  computePrdCompleteness,
  PRD_SECTION_LABELS,
  PRD_SECTION_ORDER,
  type PrdSectionName,
} from "@/lib/schemas/prd";

export const MAX_PRD_SECTION_REVISIONS = 5;

export interface PrdSectionRecord {
  id: string;
  section: string;
  content: string;
  version: number;
  updatedBy: "agent" | "user";
  updatedAt: Date;
}

export async function getPrdCompletenessForProject(
  projectId: string,
  db: AppDatabase | DbTransaction = getDb(),
) {
  const rows = await db
    .select({ section: prdSections.section })
    .from(prdSections)
    .where(eq(prdSections.projectId, projectId));
  return computePrdCompleteness(rows.map((r) => r.section));
}

export async function listPrdForProject(
  userId: string,
  projectId: string,
  options?: { includeRevisions?: boolean },
) {
  const includeRevisions = options?.includeRevisions ?? true;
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
      id: prdSections.id,
      section: prdSections.section,
      content: prdSections.content,
      version: prdSections.version,
      updatedBy: prdSections.updatedBy,
      updatedAt: prdSections.updatedAt,
    })
    .from(prdSections)
    .where(eq(prdSections.projectId, projectId));

  const revisions = includeRevisions
    ? await getDb()
        .select({
          id: prdRevisions.id,
          section: prdRevisions.section,
          content: prdRevisions.content,
          version: prdRevisions.version,
          createdBy: prdRevisions.createdBy,
          createdAt: prdRevisions.createdAt,
        })
        .from(prdRevisions)
        .where(eq(prdRevisions.projectId, projectId))
        .orderBy(desc(prdRevisions.version))
    : [];

  const completeness = computePrdCompleteness(rows.map((r) => r.section));

  return {
    project,
    sections: rows,
    revisions,
    completeness,
  };
}

export async function upsertPrdSectionTx(params: {
  userId: string;
  projectId: string;
  section: PrdSectionName;
  content: string;
  updatedBy: "agent" | "user";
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
      params.updatedBy === "user" &&
      !stageAtLeast(project.stage, "structure")
    ) {
      return {
        ok: false as const,
        code: "FORBIDDEN_STAGE" as const,
        message:
          "PRD hanya dapat disunting setelah project memasuki tahap struktur fitur.",
      };
    }
    if (
      params.updatedBy === "agent" &&
      (!stageAtLeast(project.stage, "structure") ||
        (project.stage === "structure" && project.structureApprovedAt === null))
    ) {
      return {
        ok: false as const,
        code: "FORBIDDEN_STAGE" as const,
        message:
          'PRD hanya dapat disunting setelah struktur fitur disetujui ("Lanjut ke PRD").',
      };
    }

    const [existing] = await tx
      .select()
      .from(prdSections)
      .where(
        and(
          eq(prdSections.projectId, params.projectId),
          eq(prdSections.section, params.section),
        ),
      )
      .limit(1);

    const now = new Date();
    let version = 1;

    if (existing) {
      if (existing.content.trim() !== params.content.trim()) {
        await tx.insert(prdRevisions).values({
          projectId: params.projectId,
          section: existing.section,
          content: existing.content,
          version: existing.version,
          createdBy: existing.updatedBy,
        });

        const oldRevisions = await tx
          .select({ id: prdRevisions.id })
          .from(prdRevisions)
          .where(
            and(
              eq(prdRevisions.projectId, params.projectId),
              eq(prdRevisions.section, params.section),
            ),
          )
          .orderBy(desc(prdRevisions.version))
          .offset(MAX_PRD_SECTION_REVISIONS);
        if (oldRevisions.length > 0) {
          await tx
            .delete(prdRevisions)
            .where(
              inArray(
                prdRevisions.id,
                oldRevisions.map((r) => r.id),
              ),
            );
        }
      }

      version = existing.version + 1;
      await tx
        .update(prdSections)
        .set({
          content: params.content,
          version,
          updatedBy: params.updatedBy,
          updatedAt: now,
        })
        .where(eq(prdSections.id, existing.id));
    } else {
      await tx.insert(prdSections).values({
        projectId: params.projectId,
        section: params.section,
        content: params.content,
        version: 1,
        updatedBy: params.updatedBy,
        updatedAt: now,
      });
    }

    const allSections = await tx
      .select({ section: prdSections.section })
      .from(prdSections)
      .where(eq(prdSections.projectId, params.projectId));

    const completeness = computePrdCompleteness(
      allSections.map((s) => s.section),
    );

    const nextStage =
      project.stage && !stageAtLeast(project.stage, "prd")
        ? "prd"
        : project.stage;

    await tx
      .update(projects)
      .set({
        ...(nextStage ? { stage: nextStage } : {}),
        updatedAt: now,
      })
      .where(eq(projects.id, params.projectId));

    await recordEventInTx(tx, params.projectId, "prd.updated", {
      section: params.section,
      version,
      updatedBy: params.updatedBy,
    });

    return {
      ok: true as const,
      project: {
        ...project,
        ...(nextStage ? { stage: nextStage } : {}),
        updatedAt: now,
      },
      section: params.section,
      version,
      done: completeness.done,
      missing: completeness.missing,
    };
    });
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      return { ok: false as const, code: "CONFLICT" as const };
    }
    throw err;
  }
}

export function compileFullPrdMarkdown(
  projectTitle: string,
  sections: Array<{ section: string; content: string }>,
): string {
  const map = new Map(sections.map((s) => [s.section, s.content]));
  const parts: string[] = [`# PRD — ${projectTitle}`, ""];

  for (const sec of PRD_SECTION_ORDER) {
    const label = PRD_SECTION_LABELS[sec];
    const content = map.get(sec) ?? "_Belum ditulis._";
    parts.push(`## ${label}`, "", content.trim(), "");
  }

  return parts.join("\n");
}

export async function deletePrdRevisionTx(params: {
  userId: string;
  projectId: string;
  section: PrdSectionName;
  revisionId: string;
}) {
  return withTransaction(async (tx) => {
    const [project] = await tx
      .select({ id: projects.id })
      .from(projects)
      .where(
        and(eq(projects.id, params.projectId), eq(projects.userId, params.userId)),
      )
      .limit(1);

    if (!project) {
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    const deleted = await tx
      .delete(prdRevisions)
      .where(
        and(
          eq(prdRevisions.id, params.revisionId),
          eq(prdRevisions.projectId, params.projectId),
          eq(prdRevisions.section, params.section),
        ),
      )
      .returning({ id: prdRevisions.id });

    return { ok: true as const, deletedCount: deleted.length };
  });
}

export async function clearPrdSectionRevisionsTx(params: {
  userId: string;
  projectId: string;
  section: PrdSectionName;
}) {
  return withTransaction(async (tx) => {
    const [project] = await tx
      .select({ id: projects.id })
      .from(projects)
      .where(
        and(eq(projects.id, params.projectId), eq(projects.userId, params.userId)),
      )
      .limit(1);

    if (!project) {
      return { ok: false as const, code: "NOT_FOUND" as const };
    }

    const deleted = await tx
      .delete(prdRevisions)
      .where(
        and(
          eq(prdRevisions.projectId, params.projectId),
          eq(prdRevisions.section, params.section),
        ),
      )
      .returning({ id: prdRevisions.id });

    return { ok: true as const, deletedCount: deleted.length };
  });
}

