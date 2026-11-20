import { resolveDesignFoundationBySlug } from "@/db/repositories/design-foundations-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { buildDesignExportZip } from "@/design/export";
import { resolveDesignTokens } from "@/design/tokens";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await requireSession();
  if (!session) return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);

  const { id } = await context.params;
  if (!isValidUuid(id)) return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);

  const summary = await getDesignProjectSummaryForUser(session.user.id, id);
  if (!summary || !summary.design) {
    return apiError("NOT_FOUND", "Desain tidak ditemukan.", 404);
  }

  const foundation = await resolveDesignFoundationBySlug(
    summary.design.foundationSlug,
  );
  if (!foundation) return apiError("NOT_FOUND", "Fondasi desain tidak ditemukan.", 404);

  const tokens = resolveDesignTokens(
    foundation,
    summary.design.tokensOverride,
    summary.design.uiStyle,
  );
  const zipBytes = buildDesignExportZip({
    projectTitle: summary.project.title,
    platform: summary.design.platform,
    foundation,
    uiStyle: summary.design.uiStyle,
    tokens,
    pages: summary.pages,
    designNotes: summary.design.designNotes,
    language: summary.project.language,
  });

  return new Response(Buffer.from(zipBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="designkit-${summary.project.id.slice(0, 8)}.zip"`,
    },
  });
}

