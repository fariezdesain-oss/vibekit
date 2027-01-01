import { and, asc, count, eq, ne, sql } from "drizzle-orm";
import {
  isDesignMediaModelMimeType,
  MAX_DESIGN_MEDIA_ASSETS,
  MAX_DESIGN_MEDIA_GLB_ASSETS,
  MAX_DESIGN_MEDIA_PROJECT_BYTES,
  type DesignMediaAssetMeta,
  type DesignMediaAssetRecord,
  type DesignMediaMimeType,
} from "@/core/design-media";
import { getDb, withTransaction } from "@/db/client";
import { recordEventInTx } from "@/db/repositories/events-repo";
import { designMediaAssets, projects } from "@/db/schema";
import { awaitForUpdate } from "@/db/tx-helpers";

function mapRowToMeta(row: {
  id: string;
  slug: string;
  filename: string;
  altText: string;
  mimeType: DesignMediaMimeType;
  width: number;
  height: number;
  sizeBytes: number;
  createdAt: Date;
}): DesignMediaAssetMeta {
  return {
    id: row.id,
    slug: row.slug,
    filename: row.filename,
    altText: row.altText,
    mimeType: row.mimeType,
    width: row.width,
    height: row.height,
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listDesignMediaAssetMetaForProject(
  userId: string,
  projectId: string,
): Promise<DesignMediaAssetMeta[]> {
  const rows = await getDb()
    .select({
      id: designMediaAssets.id,
      slug: designMediaAssets.slug,
      filename: designMediaAssets.filename,
      altText: designMediaAssets.altText,
      mimeType: designMediaAssets.mimeType,
      width: designMediaAssets.width,
      height: designMediaAssets.height,
      sizeBytes: designMediaAssets.sizeBytes,
      createdAt: designMediaAssets.createdAt,
    })
    .from(designMediaAssets)
    .innerJoin(projects, eq(designMediaAssets.projectId, projects.id))
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .orderBy(asc(designMediaAssets.createdAt))
    .limit(MAX_DESIGN_MEDIA_ASSETS);

  return rows.map(mapRowToMeta);
}

export async function listDesignMediaAssetsForProject(
  userId: string,
  projectId: string,
  options?: { includeModels?: boolean },
): Promise<DesignMediaAssetRecord[]> {
  const includeModels = options?.includeModels ?? true;
  const conditions = [eq(projects.id, projectId), eq(projects.userId, userId)];
  if (!includeModels) {
    conditions.push(ne(designMediaAssets.mimeType, "model/gltf-binary"));
  }
  const rows = await getDb()
    .select({
      id: designMediaAssets.id,
      slug: designMediaAssets.slug,
      filename: designMediaAssets.filename,
      altText: designMediaAssets.altText,
      mimeType: designMediaAssets.mimeType,
      width: designMediaAssets.width,
      height: designMediaAssets.height,
      sizeBytes: designMediaAssets.sizeBytes,
      dataBase64: designMediaAssets.dataBase64,
      createdAt: designMediaAssets.createdAt,
    })
    .from(designMediaAssets)
    .innerJoin(projects, eq(designMediaAssets.projectId, projects.id))
    .where(and(...conditions))
    .orderBy(asc(designMediaAssets.createdAt))
    .limit(MAX_DESIGN_MEDIA_ASSETS);

  return rows.map((row) => ({
    ...mapRowToMeta(row),
    dataBase64: row.dataBase64,
  }));
}

export async function getDesignMediaAssetById(
  userId: string,
  projectId: string,
  mediaId: string,
): Promise<DesignMediaAssetRecord | null> {
  const [row] = await getDb()
    .select({
      id: designMediaAssets.id,
      slug: designMediaAssets.slug,
      filename: designMediaAssets.filename,
      altText: designMediaAssets.altText,
      mimeType: designMediaAssets.mimeType,
      width: designMediaAssets.width,
      height: designMediaAssets.height,
      sizeBytes: designMediaAssets.sizeBytes,
      dataBase64: designMediaAssets.dataBase64,
      createdAt: designMediaAssets.createdAt,
    })
    .from(designMediaAssets)
    .innerJoin(projects, eq(designMediaAssets.projectId, projects.id))
    .where(
      and(
        eq(designMediaAssets.id, mediaId),
        eq(designMediaAssets.projectId, projectId),
        eq(projects.userId, userId),
      ),
    )
    .limit(1);

  return row ? { ...mapRowToMeta(row), dataBase64: row.dataBase64 } : null;
}

export async function addDesignMediaAssetTx(params: {
  userId: string;
  projectId: string;
  slug: string;
  filename: string;
  altText: string;
  mimeType: DesignMediaMimeType;
  width: number;
  height: number;
  sizeBytes: number;
  dataBase64: string;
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

    const [statsRow] = await tx
      .select({
        total: count(),
        totalBytes: sql<number>`coalesce(sum(${designMediaAssets.sizeBytes}), 0)`,
        glbCount: sql<number>`count(*) filter (where ${designMediaAssets.mimeType} = 'model/gltf-binary')`,
      })
      .from(designMediaAssets)
      .where(eq(designMediaAssets.projectId, params.projectId));

    const currentTotal = Number(statsRow?.total ?? 0);
    const currentTotalBytes = Number(statsRow?.totalBytes ?? 0);
    const currentGlbCount = Number(statsRow?.glbCount ?? 0);

    if (currentTotal >= MAX_DESIGN_MEDIA_ASSETS) {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message: `Maksimal ${MAX_DESIGN_MEDIA_ASSETS} aset media per project telah tercapai. Hapus aset lama terlebih dahulu.`,
      };
    }

    if (
      isDesignMediaModelMimeType(params.mimeType) &&
      currentGlbCount >= MAX_DESIGN_MEDIA_GLB_ASSETS
    ) {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message: `Maksimal ${MAX_DESIGN_MEDIA_GLB_ASSETS} model 3D (.glb) per project telah tercapai. Hapus model lama terlebih dahulu.`,
      };
    }

    if (currentTotalBytes + params.sizeBytes > MAX_DESIGN_MEDIA_PROJECT_BYTES) {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message: `Total ukuran aset media project melebihi batas maksimal ${Math.round(MAX_DESIGN_MEDIA_PROJECT_BYTES / (1024 * 1024))} MB.`,
      };
    }

    const existingSlugs = new Set(
      (
        await tx
          .select({ slug: designMediaAssets.slug })
          .from(designMediaAssets)
          .where(eq(designMediaAssets.projectId, params.projectId))
      ).map((r) => r.slug),
    );

    const slugBase = params.slug.slice(0, 42).replace(/-+$/, "") || "media";
    let uniqueSlug = params.slug;
    let suffix = 2;
    while (existingSlugs.has(uniqueSlug)) {
      uniqueSlug = `${slugBase}-${suffix}`;
      suffix += 1;
    }

    const [created] = await tx
      .insert(designMediaAssets)
      .values({
        projectId: params.projectId,
        slug: uniqueSlug,
        filename: params.filename,
        altText: params.altText,
        mimeType: params.mimeType,
        width: params.width,
        height: params.height,
        sizeBytes: params.sizeBytes,
        dataBase64: params.dataBase64,
      })
      .returning();

    if (!created) {
      throw new Error("Gagal menyimpan aset media.");
    }

    await recordEventInTx(tx, params.projectId, "design.media_added", {
      mediaId: created.id,
      slug: created.slug,
    });

    return {
      ok: true as const,
      asset: mapRowToMeta(created),
    };
  });
}

export async function deleteDesignMediaAssetTx(
  userId: string,
  projectId: string,
  mediaId: string,
) {
  return withTransaction(async (tx) => {
    const [project] = await awaitForUpdate(
      tx
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
        .limit(1),
    );

    if (!project) return null;

    const [deleted] = await tx
      .delete(designMediaAssets)
      .where(
        and(
          eq(designMediaAssets.id, mediaId),
          eq(designMediaAssets.projectId, projectId),
        ),
      )
      .returning({
        id: designMediaAssets.id,
        slug: designMediaAssets.slug,
      });

    if (deleted) {
      await recordEventInTx(tx, projectId, "design.media_removed", {
        mediaId: deleted.id,
        slug: deleted.slug,
      });
    }

    return deleted ?? null;
  });
}
