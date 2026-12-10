import { and, asc, count, eq } from "drizzle-orm";
import {
  MAX_DESIGN_REFERENCES,
  type DesignReferenceKind,
  type DesignReferenceMeta,
  type DesignReferenceRecord,
} from "@/core/design-references";
import { getDb, withTransaction } from "@/db/client";
import { recordEventInTx } from "@/db/repositories/events-repo";
import { designReferences, projects } from "@/db/schema";
import { awaitForUpdate } from "@/db/tx-helpers";

function mapRowToRecord(row: {
  id: string;
  filename: string;
  mimeType: string;
  kind: DesignReferenceKind;
  sizeBytes: number;
  dataBase64: string | null;
  textContent: string | null;
  createdAt: Date;
}): DesignReferenceRecord {
  return {
    id: row.id,
    filename: row.filename,
    mimeType: row.mimeType,
    kind: row.kind,
    sizeBytes: row.sizeBytes,
    dataBase64: row.dataBase64,
    textContent: row.textContent,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toDesignReferenceMeta(
  record: DesignReferenceRecord,
): DesignReferenceMeta {
  return {
    id: record.id,
    filename: record.filename,
    mimeType: record.mimeType,
    kind: record.kind,
    sizeBytes: record.sizeBytes,
    createdAt: record.createdAt,
  };
}

export async function listDesignReferenceMetaForProject(
  userId: string,
  projectId: string,
): Promise<DesignReferenceMeta[]> {
  const rows = await getDb()
    .select({
      id: designReferences.id,
      filename: designReferences.filename,
      mimeType: designReferences.mimeType,
      kind: designReferences.kind,
      sizeBytes: designReferences.sizeBytes,
      createdAt: designReferences.createdAt,
    })
    .from(designReferences)
    .innerJoin(projects, eq(designReferences.projectId, projects.id))
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .orderBy(asc(designReferences.createdAt))
    .limit(MAX_DESIGN_REFERENCES);

  return rows.map((row) => ({
    id: row.id,
    filename: row.filename,
    mimeType: row.mimeType,
    kind: row.kind,
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function listDesignReferencesForProject(
  userId: string,
  projectId: string,
): Promise<DesignReferenceRecord[]> {
  const rows = await getDb()
    .select({
      id: designReferences.id,
      filename: designReferences.filename,
      mimeType: designReferences.mimeType,
      kind: designReferences.kind,
      sizeBytes: designReferences.sizeBytes,
      dataBase64: designReferences.dataBase64,
      textContent: designReferences.textContent,
      createdAt: designReferences.createdAt,
    })
    .from(designReferences)
    .innerJoin(projects, eq(designReferences.projectId, projects.id))
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .orderBy(asc(designReferences.createdAt))
    .limit(MAX_DESIGN_REFERENCES);

  return rows.map(mapRowToRecord);
}

export async function getDesignReferenceById(
  userId: string,
  projectId: string,
  refId: string,
): Promise<DesignReferenceRecord | null> {
  const [row] = await getDb()
    .select({
      id: designReferences.id,
      filename: designReferences.filename,
      mimeType: designReferences.mimeType,
      kind: designReferences.kind,
      sizeBytes: designReferences.sizeBytes,
      dataBase64: designReferences.dataBase64,
      textContent: designReferences.textContent,
      createdAt: designReferences.createdAt,
    })
    .from(designReferences)
    .innerJoin(projects, eq(designReferences.projectId, projects.id))
    .where(
      and(
        eq(designReferences.id, refId),
        eq(designReferences.projectId, projectId),
        eq(projects.userId, userId),
      ),
    )
    .limit(1);

  return row ? mapRowToRecord(row) : null;
}

export interface AddDesignReferenceInput {
  filename: string;
  mimeType: string;
  kind: DesignReferenceKind;
  sizeBytes: number;
  dataBase64: string | null;
  textContent: string | null;
}

export async function addDesignReferencesTx(params: {
  userId: string;
  projectId: string;
  files: ReadonlyArray<AddDesignReferenceInput>;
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
      .from(designReferences)
      .where(eq(designReferences.projectId, params.projectId));

    const currentTotal = Number(totalRow?.total ?? 0);
    if (currentTotal + params.files.length > MAX_DESIGN_REFERENCES) {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message: `Maksimal ${MAX_DESIGN_REFERENCES} file referensi per project telah tercapai (${currentTotal}/${MAX_DESIGN_REFERENCES}). Hapus salah satu file untuk mengunggah yang baru.`,
      };
    }

    const saved: DesignReferenceMeta[] = [];
    for (const file of params.files) {
      const [created] = await tx
        .insert(designReferences)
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
        throw new Error("Gagal menyimpan file referensi.");
      }

      saved.push(toDesignReferenceMeta(mapRowToRecord(created)));
    }

    if (saved.length > 0) {
      await recordEventInTx(tx, params.projectId, "design.references_added", {
        count: saved.length,
        filenames: saved.map((ref) => ref.filename),
      });
    }

    return {
      ok: true as const,
      references: saved,
    };
  });
}

export async function addDesignReferenceTx(params: {
  userId: string;
  projectId: string;
  filename: string;
  mimeType: string;
  kind: DesignReferenceKind;
  sizeBytes: number;
  dataBase64: string | null;
  textContent: string | null;
}) {
  const res = await addDesignReferencesTx({
    userId: params.userId,
    projectId: params.projectId,
    files: [
      {
        filename: params.filename,
        mimeType: params.mimeType,
        kind: params.kind,
        sizeBytes: params.sizeBytes,
        dataBase64: params.dataBase64,
        textContent: params.textContent,
      },
    ],
  });
  if (!res.ok) return res;
  return {
    ok: true as const,
    reference: res.references[0]!,
  };
}

export async function deleteDesignReferenceTx(
  userId: string,
  projectId: string,
  refId: string,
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
      .delete(designReferences)
      .where(
        and(
          eq(designReferences.id, refId),
          eq(designReferences.projectId, projectId),
        ),
      )
      .returning({
        id: designReferences.id,
        filename: designReferences.filename,
      });

    if (deleted) {
      await recordEventInTx(tx, projectId, "design.reference_removed", {
        refId: deleted.id,
        filename: deleted.filename,
      });
    }

    return deleted ?? null;
  });
}
