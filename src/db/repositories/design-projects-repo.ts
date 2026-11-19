import { and, asc, count, eq } from "drizzle-orm";
import { canModifyDesignSetup } from "@/core/design-state";
import { getDb, withTransaction } from "@/db/client";
import {
  ensureFoundationRowInDb,
  resolveDesignFoundationBySlug,
} from "@/db/repositories/design-foundations-repo";
import { recordEventInTx } from "@/db/repositories/events-repo";
import { getPrdCompletenessForProject } from "@/db/repositories/prd-repo";
import {
  designComments,
  designPages,
  designProjects,
  projects,
} from "@/db/schema";
import { pickReadableContrast } from "@/design/contrast";
import type {
  DesignPlatform,
  DesignTokensOverride,
} from "@/lib/schemas/design";

export async function getDesignProjectSummaryForUser(
  userId: string,
  projectId: string,
) {
  const [project] = await getDb()
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .limit(1);

  if (!project) return null;

  const [design] = await getDb()
    .select()
    .from(designProjects)
    .where(eq(designProjects.projectId, projectId))
    .limit(1);

  const pages = await getDb()
    .select()
    .from(designPages)
    .where(eq(designPages.projectId, projectId))
    .orderBy(asc(designPages.position));

  const openCommentRows =
    pages.length > 0
      ? await getDb()
          .select({
            pageId: designComments.pageId,
            total: count(),
          })
          .from(designComments)
          .innerJoin(designPages, eq(designComments.pageId, designPages.id))
          .where(
            and(
              eq(designPages.projectId, projectId),
              eq(designComments.status, "open"),
            ),
          )
          .groupBy(designComments.pageId)
      : [];

  const openCommentsByPageId = new Map(
    openCommentRows.map((r) => [r.pageId, Number(r.total)]),
  );

  const counts = { planned: 0, drafted: 0, revising: 0, approved: 0 };
  for (const p of pages) {
    counts[p.status] += 1;
  }

  const prdCompleteness = await getPrdCompletenessForProject(projectId);

  return {
    project,
    prdComplete: prdCompleteness.missing.length === 0,
    prdCompleteness,
    design: design ?? null,
    pages: pages.map((p) => ({
      ...p,
      openComments: openCommentsByPageId.get(p.id) ?? 0,
    })),
    counts,
  };
}

export async function listUserDesignProjects(userId: string) {
  const userProjects = await getDb()
    .select()
    .from(projects)
    .where(eq(projects.userId, userId));

  const results = await Promise.all(
    userProjects.map((p) => getDesignProjectSummaryForUser(userId, p.id)),
  );

  return results
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort(
      (a, b) =>
        b.project.updatedAt.getTime() - a.project.updatedAt.getTime(),
    );
}

export async function startDesignProjectTx(params: {
  userId: string;
  projectId: string;
  platform: DesignPlatform;
  foundationSlug: string;
  tokensOverride?: DesignTokensOverride | null;
}) {
  const foundation = await resolveDesignFoundationBySlug(params.foundationSlug);
  if (!foundation) {
    return {
      ok: false as const,
      code: "VALIDATION_FAILED" as const,
      message: `Fondasi desain "${params.foundationSlug}" tidak ditemukan.`,
    };
  }

  if (params.tokensOverride?.primary) {
    const contrast = pickReadableContrast(params.tokensOverride.primary);
    if (!contrast.ok) {
      return {
        ok: false as const,
        code: "VALIDATION_FAILED" as const,
        message: contrast.message,
      };
    }
  }

  return withTransaction(async (tx) => {
    const [project] = await tx
      .select()
      .from(projects)
      .where(
        and(eq(projects.id, params.projectId), eq(projects.userId, params.userId)),
      )
      .limit(1);

    if (!project) {
      return {
        ok: false as const,
        code: "NOT_FOUND" as const,
        message: "Project tidak ditemukan.",
      };
    }

    const prd = await getPrdCompletenessForProject(params.projectId);
    if (prd.missing.length > 0) {
      return {
        ok: false as const,
        code: "DESIGN_NOT_READY" as const,
        message: `PRD belum lengkap (${prd.done.length}/7 bagian). Selesaikan seluruh bagian PRD di VibeKit terlebih dahulu.`,
      };
    }

    const [existing] = await tx
      .select()
      .from(designProjects)
      .where(eq(designProjects.projectId, params.projectId))
      .limit(1);

    if (existing) {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message: "Desain untuk project ini sudah dimulai.",
      };
    }

    await ensureFoundationRowInDb(params.foundationSlug);

    const [created] = await tx
      .insert(designProjects)
      .values({
        projectId: params.projectId,
        platform: params.platform,
        foundationSlug: params.foundationSlug,
        tokensOverride: params.tokensOverride ?? null,
        status: "planning",
      })
      .returning();

    await recordEventInTx(tx, params.projectId, "design.status_changed", {
      status: "planning",
      platform: params.platform,
      foundationSlug: params.foundationSlug,
    });

    return { ok: true as const, design: created };
  });
}

export async function updateDesignSetupTx(params: {
  userId: string;
  projectId: string;
  platform?: DesignPlatform;
  foundationSlug?: string;
  tokensOverride?: DesignTokensOverride | null;
}) {
  if (params.foundationSlug) {
    const foundation = await resolveDesignFoundationBySlug(
      params.foundationSlug,
    );
    if (!foundation) {
      return {
        ok: false as const,
        code: "VALIDATION_FAILED" as const,
        message: `Fondasi desain "${params.foundationSlug}" tidak ditemukan.`,
      };
    }
    await ensureFoundationRowInDb(params.foundationSlug);
  }

  if (params.tokensOverride?.primary) {
    const contrast = pickReadableContrast(params.tokensOverride.primary);
    if (!contrast.ok) {
      return {
        ok: false as const,
        code: "VALIDATION_FAILED" as const,
        message: contrast.message,
      };
    }
  }

  return withTransaction(async (tx) => {
    const [project] = await tx
      .select({ id: projects.id })
      .from(projects)
      .where(
        and(eq(projects.id, params.projectId), eq(projects.userId, params.userId)),
      )
      .limit(1);

    if (!project) {
      return {
        ok: false as const,
        code: "NOT_FOUND" as const,
        message: "Project tidak ditemukan.",
      };
    }

    const [design] = await tx
      .select()
      .from(designProjects)
      .where(eq(designProjects.projectId, params.projectId))
      .limit(1);

    if (!design) {
      return {
        ok: false as const,
        code: "NOT_FOUND" as const,
        message: "Desain belum dimulai.",
      };
    }

    const pages = await tx
      .select({ status: designPages.status })
      .from(designPages)
      .where(eq(designPages.projectId, params.projectId));

    const draftedCount = pages.filter((p) => p.status !== "planned").length;
    if (!canModifyDesignSetup(draftedCount)) {
      return {
        ok: false as const,
        code: "CONFLICT" as const,
        message:
          "Platform dan fondasi terkunci karena sudah ada halaman yang dibuat. Hapus desain jika ingin mulai ulang.",
      };
    }

    const [updated] = await tx
      .update(designProjects)
      .set({
        platform: params.platform ?? design.platform,
        foundationSlug: params.foundationSlug ?? design.foundationSlug,
        tokensOverride:
          params.tokensOverride !== undefined
            ? params.tokensOverride
            : design.tokensOverride,
        updatedAt: new Date(),
      })
      .where(eq(designProjects.id, design.id))
      .returning();

    await recordEventInTx(tx, params.projectId, "design.setup_updated", {
      platform: updated.platform,
      foundationSlug: updated.foundationSlug,
    });

    return { ok: true as const, design: updated };
  });
}

export async function deleteDesignProjectTx(userId: string, projectId: string) {
  return withTransaction(async (tx) => {
    const [project] = await tx
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
      .limit(1);

    if (!project) {
      return null;
    }

    await tx.delete(designPages).where(eq(designPages.projectId, projectId));
    const [deleted] = await tx
      .delete(designProjects)
      .where(eq(designProjects.projectId, projectId))
      .returning({ id: designProjects.id });

    if (deleted) {
      await recordEventInTx(tx, projectId, "design.status_changed", {
        status: "not_started",
      });
    }

    return deleted ?? null;
  });
}

