import { resolveDesignFoundationBySlug } from "@/db/repositories/design-foundations-repo";
import { getDesignPageWithVersions } from "@/db/repositories/design-pages-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { listDesignReferencesForProject } from "@/db/repositories/design-references-repo";
import type { AuthenticatedTokenContext } from "@/db/repositories/tokens-repo";
import { generateDesignMd } from "@/design/design-md";
import { renderStyleShowcaseBody } from "@/design/styles/kit/showcase";
import { resolveDesignTokens } from "@/design/tokens";
import { isValidUuid } from "@/lib/api-response";

const DESIGN_MD_RE =
  /^vibekit:\/\/project\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/design-md$/i;
const DESIGN_PAGE_RE =
  /^vibekit:\/\/project\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/design\/pages\/([a-z0-9]+(?:-[a-z0-9]+)*)$/i;
const DESIGN_STYLE_REFERENCE_RE =
  /^vibekit:\/\/project\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/design\/style-reference$/i;

export function listDesignKitResourceTemplates() {
  return [
    {
      uriTemplate: "vibekit://project/{project_id}/design-md",
      name: "Project DESIGN.md",
      description: "Dokumen DESIGN.md berisi token, aturan visual, daftar halaman, dan catatan agent.",
      mimeType: "text/markdown",
    },
    {
      uriTemplate: "vibekit://project/{project_id}/design/pages/{page_key}",
      name: "Design Page HTML",
      description: "HTML tersanitasi versi terbaru untuk sebuah halaman DesignKit.",
      mimeType: "text/html",
    },
    {
      uriTemplate: "vibekit://project/{project_id}/design/style-reference",
      name: "Style Reference Showcase",
      description: "Lembar spesimen referensi komponen dan token Style Kit untuk gaya proyek aktif.",
      mimeType: "text/html",
    },
  ];
}

export async function readDesignKitResource(
  uri: string,
  auth: AuthenticatedTokenContext,
) {
  const trimmed = uri.trim();
  const mdMatch = DESIGN_MD_RE.exec(trimmed);
  if (mdMatch) {
    const projectId = mdMatch[1]!.toLowerCase();
    if (!isValidUuid(projectId)) {
      throw new Error(`Resource DesignKit tidak valid: ${uri}`);
    }
    if (
      auth.scopedProjectId &&
      auth.scopedProjectId.toLowerCase() !== projectId
    ) {
      throw new Error("Token tidak memiliki akses ke project tersebut.");
    }
    const summary = await getDesignProjectSummaryForUser(auth.userId, projectId);
    if (!summary || !summary.design) {
      throw new Error("Desain untuk project ini belum tersedia.");
    }
    const [foundation, references] = await Promise.all([
      resolveDesignFoundationBySlug(summary.design.foundationSlug),
      listDesignReferencesForProject(auth.userId, projectId),
    ]);
    if (!foundation) throw new Error("Fondasi desain tidak ditemukan.");
    const tokens = resolveDesignTokens(
      foundation,
      summary.design.tokensOverride,
      summary.design.uiStyle,
    );
    const text = generateDesignMd({
      projectTitle: summary.project.title,
      platform: summary.design.platform,
      foundation,
      uiStyle: summary.design.uiStyle,
      tokens,
      pages: summary.pages,
      userBrief: summary.design.userBrief,
      references,
      designNotes: summary.design.designNotes,
    });
    return {
      contents: [{ uri, mimeType: "text/markdown", text }],
    };
  }

  const pageMatch = DESIGN_PAGE_RE.exec(trimmed);
  if (pageMatch) {
    const projectId = pageMatch[1]!.toLowerCase();
    const pageKey = pageMatch[2]!.toLowerCase();
    if (!isValidUuid(projectId)) {
      throw new Error(`Resource DesignKit tidak valid: ${uri}`);
    }
    if (
      auth.scopedProjectId &&
      auth.scopedProjectId.toLowerCase() !== projectId
    ) {
      throw new Error("Token tidak memiliki akses ke project tersebut.");
    }
    const pageData = await getDesignPageWithVersions(
      auth.userId,
      projectId,
      pageKey,
    );
    if (!pageData) {
      throw new Error(`Halaman desain "${pageKey}" tidak ditemukan.`);
    }
    return {
      contents: [{ uri, mimeType: "text/html", text: pageData.html }],
    };
  }

  const refMatch = DESIGN_STYLE_REFERENCE_RE.exec(trimmed);
  if (refMatch) {
    const projectId = refMatch[1]!.toLowerCase();
    if (!isValidUuid(projectId)) {
      throw new Error(`Resource DesignKit tidak valid: ${uri}`);
    }
    if (
      auth.scopedProjectId &&
      auth.scopedProjectId.toLowerCase() !== projectId
    ) {
      throw new Error("Token tidak memiliki akses ke project tersebut.");
    }
    const summary = await getDesignProjectSummaryForUser(auth.userId, projectId);
    if (!summary || !summary.design) {
      throw new Error("Desain untuk project ini belum tersedia.");
    }
    const foundation = await resolveDesignFoundationBySlug(
      summary.design.foundationSlug,
    );
    if (!foundation) throw new Error("Fondasi desain tidak ditemukan.");
    const tokens = resolveDesignTokens(
      foundation,
      summary.design.tokensOverride,
      summary.design.uiStyle,
    );
    const html = renderStyleShowcaseBody({
      slug: summary.design.uiStyle,
      tokens,
      platform: summary.design.platform,
      language: summary.project.language,
    });
    return {
      contents: [{ uri, mimeType: "text/html", text: html }],
    };
  }

  throw new Error(`Resource DesignKit tidak dikenali: ${uri}`);
}

