import { and, count, desc, eq } from "drizzle-orm";
import { getDb, withTransaction } from "@/db/client";
import { awaitForUpdate, isPgUniqueViolation } from "@/db/tx-helpers";
import { designTemplatePacks, users } from "@/db/schema";
import {
  MAX_USER_TEMPLATE_PACKS,
  type SavedTemplatePackItem,
} from "@/design/templates/packs";
import type { DesignTemplatePackPayload } from "@/lib/schemas/design";

function toSavedTemplatePackItem(
  row: typeof designTemplatePacks.$inferSelect,
): SavedTemplatePackItem {
  return {
    id: row.id,
    source: "user",
    slug: row.slug,
    name: row.name,
    description: row.description,
    category: row.payload.category ?? "custom",
    payload: row.payload,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listDesignTemplatePacksForUser(
  userId: string,
): Promise<SavedTemplatePackItem[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(designTemplatePacks)
    .where(eq(designTemplatePacks.userId, userId))
    .orderBy(desc(designTemplatePacks.createdAt));
  return rows.map(toSavedTemplatePackItem);
}

export async function createDesignTemplatePackForUser(params: {
  userId: string;
  slug: string;
  payload: DesignTemplatePackPayload;
}): Promise<
  | { ok: true; pack: SavedTemplatePackItem }
  | { ok: false; code: "LIMIT_REACHED" | "CONFLICT" | "NOT_FOUND"; message: string }
> {
  return withTransaction(async (tx) => {
    const [owner] = await awaitForUpdate(
      tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, params.userId))
        .limit(1),
    );
    if (!owner) {
      return {
        ok: false as const,
        code: "NOT_FOUND" as const,
        message: "Pengguna tidak ditemukan.",
      };
    }

    const existingRows = await tx
      .select({ id: designTemplatePacks.id, slug: designTemplatePacks.slug })
      .from(designTemplatePacks)
      .where(eq(designTemplatePacks.userId, params.userId));

    if (existingRows.length >= MAX_USER_TEMPLATE_PACKS) {
      return {
        ok: false as const,
        code: "LIMIT_REACHED" as const,
        message: `Maksimal ${MAX_USER_TEMPLATE_PACKS} Template Pack tersimpan per akun. Hapus pack lama terlebih dahulu.`,
      };
    }

    const usedSlugs = new Set(existingRows.map((row) => row.slug));
    const slugBase = params.slug.slice(0, 48).replace(/-+$/, "") || "pack";
    let finalSlug = params.slug.slice(0, 56);
    let suffix = 2;
    while (usedSlugs.has(finalSlug)) {
      finalSlug = `${slugBase}-${suffix}`.slice(0, 56);
      suffix += 1;
    }

    const finalPayload: DesignTemplatePackPayload = {
      ...params.payload,
      slug: finalSlug,
    };

    try {
      const [inserted] = await tx
        .insert(designTemplatePacks)
        .values({
          userId: params.userId,
          slug: finalSlug,
          name: finalPayload.name,
          description: finalPayload.description ?? "",
          category: finalPayload.category ?? "custom",
          payload: finalPayload,
        })
        .returning();

      return {
        ok: true as const,
        pack: toSavedTemplatePackItem(inserted!),
      };
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        return {
          ok: false as const,
          code: "CONFLICT" as const,
          message: "Slug Template Pack sudah digunakan. Coba lagi.",
        };
      }
      throw err;
    }
  });
}

export async function countDesignTemplatePacksForUser(
  userId: string,
): Promise<number> {
  const db = getDb();
  const [row] = await db
    .select({ total: count() })
    .from(designTemplatePacks)
    .where(eq(designTemplatePacks.userId, userId));
  return Number(row?.total ?? 0);
}

export async function deleteDesignTemplatePackForUser(
  userId: string,
  packId: string,
): Promise<boolean> {
  const db = getDb();
  const deleted = await db
    .delete(designTemplatePacks)
    .where(
      and(
        eq(designTemplatePacks.id, packId),
        eq(designTemplatePacks.userId, userId),
      ),
    )
    .returning({ id: designTemplatePacks.id });
  return deleted.length > 0;
}
