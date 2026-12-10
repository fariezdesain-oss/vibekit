import { and, asc, count, eq } from "drizzle-orm";
import {
  MAX_PROJECT_ATTACHMENTS,
  type ProjectAttachmentKind,
  type ProjectAttachmentMeta,
  type ProjectAttachmentRecord,
} from "@/core/project-attachments";
import { getDb, withTransaction } from "@/db/client";
import { recordEventInTx } from "@/db/repositories/events-repo";
import { projectAttachments, projects } from "@/db/schema";
import { awaitForUpdate } from "@/db/tx-helpers";

function mapRowToMeta(row: {
  id: string;
  filename: string;
  mimeType: string;
  kind: ProjectAttachmentKind;
  sizeBytes: number;
  createdAt: Date;
}): ProjectAttachmentMeta {
  return {
    id: row.id,
    filename: row.filename,
    mimeType: row.mimeType,
    kind: row.kind,
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapRowToRecord(row: {
  id: string;
  filename: string;
  mimeType: string;
  kind: ProjectAttachmentKind;
  sizeBytes: number;
  dataBase64: string | null;
  textContent: string | null;
  createdAt: Date;
}): ProjectAttachmentRecord {
  return {
    ...mapRowToMeta(row),
    dataBase64: row.dataBase64,
    textContent: row.textContent,
  };
}

export function toProjectAttachmentMeta(
  record: ProjectAttachmentRecord,
): ProjectAttachmentMeta {
  return {
    id: record.id,
    filename: record.filename,
    mimeType: record.mimeType,
    kind: record.kind,
    sizeBytes: record.sizeBytes,
    createdAt: record.createdAt,
  };
}

export async function listProjectAttachmentMetaForProject(
  userId: string,
  projectId: string,
): Promise<ProjectAttachmentMeta[]> {
  const rows = await getDb()
    .select({
      id: projectAttachments.id,
      filename: projectAttachments.filename,
      mimeType: projectAttachments.mimeType,
      kind: projectAttachments.kind,
      sizeBytes: projectAttachments.sizeBytes,
      createdAt: projectAttachments.createdAt,
    })
    .from(projectAttachments)
    .innerJoin(projects, eq(projectAttachments.projectId, projects.id))
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .orderBy(asc(projectAttachments.createdAt))
    .limit(MAX_PROJECT_ATTACHMENTS);

  return rows.map(mapRowToMeta);
}

export async function listProjectAttachmentsForProject(
  userId: string,
  projectId: string,
): Promise<ProjectAttachmentRecord[]> {
  const rows = await getDb()
    .select({
      id: projectAttachments.id,
      filename: projectAttachments.filename,
      mimeType: projectAttachments.mimeType,
      kind: projectAttachments.kind,
      sizeBytes: projectAttachments.sizeBytes,
      dataBase64: projectAttachments.dataBase64,
      textContent: projectAttachments.textContent,
      createdAt: projectAttachments.createdAt,
    })
    .from(projectAttachments)
    .innerJoin(projects, eq(projectAttachments.projectId, projects.id))
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .orderBy(asc(projectAttachments.createdAt))
    .limit(MAX_PROJECT_ATTACHMENTS);

  return rows.map(mapRowToRecord);
}

export async function getProjectAttachmentForUser(
  userId: string,
  projectId: string,
  attachmentId: string,
): Promise<ProjectAttachmentRecord | null> {
  const [row] = await getDb()
    .select({
      id: projectAttachments.id,
      filename: projectAttachments.filename,
      mimeType: projectAttachments.mimeType,
      kind: projectAttachments.kind,
      sizeBytes: projectAttachments.sizeBytes,
      dataBase64: projectAttachments.dataBase64,
      textContent: projectAttachments.textContent,
      createdAt: projectAttachments.createdAt,
    })
    .from(projectAttachments)
    .innerJoin(projects, eq(projectAttachments.projectId, projects.id))
    .where(
      and(
        eq(projectAttachments.id, attachmentId),
        eq(projectAttachments.projectId, projectId),
        eq(projects.userId, userId),
      ),
    )
    .limit(1);

  return row ? mapRowToRecord(row) : null;
}

export interface AddProjectAttachmentInput {
  filename: string;
  mimeType: string;
  kind: ProjectAttachmentKind;
  sizeBytes: number;
  dataBase64: string | null;
  textContent: string | null;
}

export async function addProjectAttachmentsTx(params: {
  userId: string;
  projectId: string;
  files: ReadonlyArray<AddProjectAttachmentInput>;
}) {
  return withTransaction(async (tx) => {
    const [project] = await awaitForUpdate(
      tx
        .select({ id: projects.id })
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
      return {
        ok: false as const,
        code: "NOT_FOUND" as const,
        message: "Project tidak ditemukan.",
      };
    }

    const [totalRow] = await tx
      .select({ total: count() })
      .from(projectAttachments)
      .where(eq(projectAttachments.projectId, params.projectId));

    const currentTotal = Number(totalRow?.total ?? 0);
    if (currentTotal + params.files.length > MAX_PROJECT_ATTACHMENTS) {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message: `Maksimal ${MAX_PROJECT_ATTACHMENTS} file lampiran per project telah tercapai (${currentTotal}/${MAX_PROJECT_ATTACHMENTS}). Hapus salah satu file untuk mengunggah yang baru.`,
      };
    }

    const saved: ProjectAttachmentMeta[] = [];
    for (const file of params.files) {
      const [created] = await tx
        .insert(projectAttachments)
        .values({
          projectId: params.projectId,
          filename: file.filename,
          mimeType: file.mimeType,
          kind: file.kind,
          sizeBytes: file.sizeBytes,
          dataBase64: file.dataBase64,
          textContent: file.textContent,
        })
        .returning();

      if (!created) {
        throw new Error("Gagal menyimpan lampiran project.");
      }

      saved.push(mapRowToMeta(created));
    }

    await tx
      .update(projects)
      .set({ updatedAt: new Date() })
      .where(eq(projects.id, params.projectId));

    await recordEventInTx(tx, params.projectId, "project.attachments_updated", {
      action: "added",
      count: saved.length,
    });

    return {
      ok: true as const,
      attachments: saved,
    };
  });
}

export async function deleteProjectAttachmentTx(
  userId: string,
  projectId: string,
  attachmentId: string,
) {
  return withTransaction(async (tx) => {
    const [project] = await awaitForUpdate(
      tx
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
        .limit(1),
    );

    if (!project) {
      return null;
    }

    const [deleted] = await tx
      .delete(projectAttachments)
      .where(
        and(
          eq(projectAttachments.id, attachmentId),
          eq(projectAttachments.projectId, projectId),
        ),
      )
      .returning({
        id: projectAttachments.id,
        filename: projectAttachments.filename,
      });

    if (deleted) {
      await tx
        .update(projects)
        .set({ updatedAt: new Date() })
        .where(eq(projects.id, projectId));

      await recordEventInTx(tx, projectId, "project.attachments_updated", {
        action: "removed",
        attachmentId: deleted.id,
      });
    }

    return deleted ?? null;
  });
}
