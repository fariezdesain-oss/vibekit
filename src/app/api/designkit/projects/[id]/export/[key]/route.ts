import { resolveDesignFoundationBySlug } from "@/db/repositories/design-foundations-repo";
import { getDesignPageWithVersions } from "@/db/repositories/design-pages-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import {
  buildPlannedFallbackHtml,
  renderStandalonePageHtml,
  sanitizeExportPageKey,
} from "@/design/export";
import { resolveDesignTokens } from "@/design/tokens";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { kebabKeySchema } from "@/lib/schemas/design";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; key: string }> },
) {
  const session = await requireSession();
  if (!session) return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);

  const { id, key } = await context.params;
  if (!isValidUuid(id)) return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);

  const cleanKey = key.replace(/\.html$/i, "");
  if (!kebabKeySchema.safeParse(cleanKey).success) {
    return apiError("VALIDATION_FAILED", "Key halaman tidak valid.", 400);
  }
  const [summary, pageData] = await Promise.all([
    getDesignProjectSummaryForUser(session.user.id, id),
    getDesignPageWithVersions(session.user.id, id, cleanKey),
  ]);

  if (!summary || !summary.design || !pageData) {
    return apiError("NOT_FOUND", "Halaman desain tidak ditemukan.", 404);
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
  const sanitizedHtml =
    pageData.html && pageData.html.trim().length > 0
      ? pageData.html
      : buildPlannedFallbackHtml(pageData.page.title, pageData.page.purpose);
  const html = renderStandalonePageHtml({
    sanitizedHtml,
    tokens,
    platform: summary.design.platform,
    uiStyle: summary.design.uiStyle,
    language: summary.project.language,
  });

  const safeFilename = sanitizeExportPageKey(cleanKey);
  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeFilename}.html"`,
    },
  });
}

