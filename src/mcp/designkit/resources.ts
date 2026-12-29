import { getDesignCommentAttachmentById } from "@/db/repositories/design-comments-repo";
import { resolveDesignFoundationBySlug } from "@/db/repositories/design-foundations-repo";
import { getDesignPageWithVersions } from "@/db/repositories/design-pages-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { listDesignReferencesForProject } from "@/db/repositories/design-references-repo";
import { getProjectStructure } from "@/db/repositories/features-repo";
import type { AuthenticatedTokenContext } from "@/db/repositories/tokens-repo";
import {
  CRAFT_GUIDE_TOPICS,
  getCraftGuideMarkdown,
} from "@/design/craft-guides";
import { buildResolvedDesignArtifacts } from "@/design/resolved-artifacts";
import { renderCustomStyleReferenceHtml } from "@/design/render";
import { isCustomDesignUiStyle } from "@/design/styles/catalog";
import { resolveEffectiveEffectLevel } from "@/design/styles/kit/contract";
import { renderStyleShowcaseDocument } from "@/design/styles/kit/showcase";
import { buildDesignKitCssForTask } from "@/design/task-handoff";
import { resolveDesignTokens } from "@/design/tokens";
import { isValidUuid } from "@/lib/api-response";
import {
  MAX_MCP_INLINE_PAYLOAD_BYTES,
  McpResourceUserError,
} from "@/mcp/format";

const DESIGN_MD_RE =
  /^vibekit:\/\/project\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/design-md$/i;
const DESIGN_PAGE_RE =
  /^vibekit:\/\/project\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/design\/pages\/([a-z0-9]+(?:-[a-z0-9]+)*)$/i;
const DESIGN_STYLE_REFERENCE_RE =
  /^vibekit:\/\/project\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/design\/style-reference$/i;
const DESIGN_KIT_CSS_RE =
  /^vibekit:\/\/project\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/design\/kit-css$/i;
const DESIGN_COMMENT_ATTACHMENT_RE =
  /^vibekit:\/\/project\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/design\/comment-attachments\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const CRAFT_GUIDE_RE = /^vibekit:\/\/designkit\/craft-guides\/([a-z0-9-]+)$/i;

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
    {
      uriTemplate: "vibekit://project/{project_id}/design/kit-css",
      name: "Style Kit CSS Bundle",
      description:
        "Stylesheet CSS lengkap (.nb-*/.cl-*/.gl-*/.mx-*/.nm-*/.vk-*) beserta bridge palet & radius untuk 6 Gaya Resmi DesignKit.",
      mimeType: "text/css",
    },
    {
      uriTemplate:
        "vibekit://project/{project_id}/design/comment-attachments/{attachment_id}",
      name: "Design Comment Attachment",
      description:
        "Lampiran file referensi (gambar, teks/kode, dokumen, atau biner) pada komentar revisi DesignKit.",
      mimeType: "application/octet-stream",
    },
    {
      uriTemplate: "vibekit://designkit/craft-guides/{topic}",
      name: "DesignKit Craft & Anti-Slop Guide",
      description: `Panduan spesialis on-demand Anti-Slop + Impeccable. Topik valid: ${CRAFT_GUIDE_TOPICS.join(", ")}.`,
      mimeType: "text/markdown",
    },
  ];
}

export async function readDesignKitResource(
  uri: string,
  auth: AuthenticatedTokenContext,
) {
  const trimmed = uri.trim();
  const craftGuideMatch = CRAFT_GUIDE_RE.exec(trimmed);
  if (craftGuideMatch) {
    const topic = craftGuideMatch[1]!.toLowerCase();
    const md = getCraftGuideMarkdown(topic);
    if (!md) {
      throw new McpResourceUserError(
        `Topik Craft Guide "${topic}" tidak dikenal. Pilih salah satu dari: ${CRAFT_GUIDE_TOPICS.join(", ")}.`,
      );
    }
    return {
      contents: [{ uri, mimeType: "text/markdown", text: md }],
    };
  }

  const mdMatch = DESIGN_MD_RE.exec(trimmed);
  if (mdMatch) {
    const projectId = mdMatch[1]!.toLowerCase();
    if (!isValidUuid(projectId)) {
      throw new McpResourceUserError(`Resource DesignKit tidak valid: ${uri}`);
    }
    if (
      auth.scopedProjectId &&
      auth.scopedProjectId.toLowerCase() !== projectId
    ) {
      throw new McpResourceUserError("Token tidak memiliki akses ke project tersebut.");
    }
    const summary = await getDesignProjectSummaryForUser(auth.userId, projectId, {
      includeHtml: false,
    });
    if (!summary || !summary.design) {
      throw new McpResourceUserError("Desain untuk project ini belum tersedia.");
    }
    const [foundation, structureData, references] = await Promise.all([
      summary.design.foundationSlug
        ? resolveDesignFoundationBySlug(summary.design.foundationSlug)
        : Promise.resolve(null),
      getProjectStructure(auth.userId, projectId),
      listDesignReferencesForProject(auth.userId, projectId),
    ]);
    if (summary.design.foundationSlug && !foundation) {
      throw new McpResourceUserError("Palet warna desain tidak ditemukan.");
    }
    const { designMd: text } = buildResolvedDesignArtifacts({
      projectTitle: summary.project.title,
      platform: summary.design.platform,
      foundation,
      uiStyle: summary.design.uiStyle,
      tokensOverride: summary.design.tokensOverride,
      featureNames: (structureData?.features ?? []).map((f) => f.title),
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
      throw new McpResourceUserError(`Resource DesignKit tidak valid: ${uri}`);
    }
    if (
      auth.scopedProjectId &&
      auth.scopedProjectId.toLowerCase() !== projectId
    ) {
      throw new McpResourceUserError("Token tidak memiliki akses ke project tersebut.");
    }
    const pageData = await getDesignPageWithVersions(
      auth.userId,
      projectId,
      pageKey,
    );
    if (!pageData) {
      throw new McpResourceUserError(`Halaman desain "${pageKey}" tidak ditemukan.`);
    }
    return {
      contents: [{ uri, mimeType: "text/html", text: pageData.html }],
    };
  }

  const kitCssMatch = DESIGN_KIT_CSS_RE.exec(trimmed);
  if (kitCssMatch) {
    const projectId = kitCssMatch[1]!.toLowerCase();
    if (!isValidUuid(projectId)) {
      throw new McpResourceUserError(`Resource DesignKit tidak valid: ${uri}`);
    }
    if (
      auth.scopedProjectId &&
      auth.scopedProjectId.toLowerCase() !== projectId
    ) {
      throw new McpResourceUserError("Token tidak memiliki akses ke project tersebut.");
    }
    const summary = await getDesignProjectSummaryForUser(auth.userId, projectId, {
      includeHtml: false,
    });
    if (!summary || !summary.design) {
      throw new McpResourceUserError("Desain untuk project ini belum tersedia.");
    }
    const foundation = summary.design.foundationSlug
      ? await resolveDesignFoundationBySlug(summary.design.foundationSlug)
      : null;
    if (summary.design.foundationSlug && !foundation) {
      throw new McpResourceUserError("Palet warna desain tidak ditemukan.");
    }
    const tokens = resolveDesignTokens(
      foundation,
      summary.design.tokensOverride,
      summary.design.uiStyle,
    );
    const kitCss = buildDesignKitCssForTask({
      uiStyle: summary.design.uiStyle,
      platform: summary.design.platform,
      tokens,
      hasCustomPalette: Boolean(
        foundation || summary.design.tokensOverride?.customPalette,
      ),
      hasPrimaryOverride: Boolean(summary.design.tokensOverride?.primary),
      radiusPreset: summary.design.tokensOverride?.radiusPreset,
    });
    return {
      contents: [
        {
          uri,
          mimeType: "text/css",
          text:
            kitCss ??
            "/* Mode Bebas (custom): tidak menggunakan CSS Style Kit bawaan; gunakan --vk-* tokens + shared_css + Tailwind CSS dari DESIGN.md. */",
        },
      ],
    };
  }

  const refMatch = DESIGN_STYLE_REFERENCE_RE.exec(trimmed);
  if (refMatch) {
    const projectId = refMatch[1]!.toLowerCase();
    if (!isValidUuid(projectId)) {
      throw new McpResourceUserError(`Resource DesignKit tidak valid: ${uri}`);
    }
    if (
      auth.scopedProjectId &&
      auth.scopedProjectId.toLowerCase() !== projectId
    ) {
      throw new McpResourceUserError("Token tidak memiliki akses ke project tersebut.");
    }
    const summary = await getDesignProjectSummaryForUser(auth.userId, projectId, {
      includeHtml: false,
    });
    if (!summary || !summary.design) {
      throw new McpResourceUserError("Desain untuk project ini belum tersedia.");
    }
    const [foundation, structureData] = await Promise.all([
      summary.design.foundationSlug
        ? resolveDesignFoundationBySlug(summary.design.foundationSlug)
        : Promise.resolve(null),
      getProjectStructure(auth.userId, projectId),
    ]);
    if (summary.design.foundationSlug && !foundation) {
      throw new McpResourceUserError("Palet warna desain tidak ditemukan.");
    }
    const featureNames = (structureData?.features ?? []).map((f) => f.title);
    const effectLevel = resolveEffectiveEffectLevel({
      explicitLevel: summary.design.tokensOverride?.effectLevel,
      featureNames,
    });
    const tokens = resolveDesignTokens(
      foundation,
      summary.design.tokensOverride,
      summary.design.uiStyle,
    );
    const html = isCustomDesignUiStyle(summary.design.uiStyle)
      ? renderCustomStyleReferenceHtml({
          tokens,
          platform: summary.design.platform,
          userBrief: summary.design.userBrief,
          sharedCss: summary.design.tokensOverride?.sharedCss ?? null,
          language: summary.project.language,
        })
      : renderStyleShowcaseDocument({
          slug: summary.design.uiStyle,
          tokens,
          platform: summary.design.platform,
          effectLevel,
          radiusPreset: summary.design.tokensOverride?.radiusPreset,
          language: summary.project.language,
          interactive: false,
          backgroundPattern: summary.design.tokensOverride?.backgroundPattern,
          backgroundPatternTone:
            summary.design.tokensOverride?.backgroundPatternTone,
          hasCustomPalette: Boolean(
            foundation || summary.design.tokensOverride?.customPalette,
          ),
          hasPrimaryOverride: Boolean(summary.design.tokensOverride?.primary),
        }).html;
    return {
      contents: [{ uri, mimeType: "text/html", text: html }],
    };
  }

  const attMatch = DESIGN_COMMENT_ATTACHMENT_RE.exec(trimmed);
  if (attMatch) {
    const projectId = attMatch[1]!.toLowerCase();
    const attachmentId = attMatch[2]!.toLowerCase();
    if (!isValidUuid(projectId) || !isValidUuid(attachmentId)) {
      throw new McpResourceUserError(`Resource lampiran DesignKit tidak valid: ${uri}`);
    }
    if (
      auth.scopedProjectId &&
      auth.scopedProjectId.toLowerCase() !== projectId
    ) {
      throw new McpResourceUserError("Token tidak memiliki akses ke project tersebut.");
    }
    const att = await getDesignCommentAttachmentById({
      userId: auth.userId,
      projectId,
      attachmentId,
    });
    if (!att) {
      throw new McpResourceUserError(`Lampiran komentar "${attachmentId}" tidak ditemukan.`);
    }
    if (att.textContent !== null && att.kind === "text") {
      return {
        contents: [
          { uri, mimeType: att.mimeType, text: att.textContent },
        ],
      };
    }
    if (att.kind !== "text" && att.dataBase64 === null) {
      const retentionNote = `Lampiran biner "${att.filename}" (${att.mimeType}) telah dibersihkan oleh kebijakan retensi (> 30 hari setelah komentar selesai).`;
      return {
        contents: [
          {
            uri,
            mimeType: "text/plain",
            text:
              att.textContent && att.textContent.trim().length > 0
                ? `${att.textContent}\n\n[${retentionNote}]`
                : retentionNote,
          },
        ],
      };
    }
    if (att.dataBase64 !== null) {
      if (att.dataBase64.length > MAX_MCP_INLINE_PAYLOAD_BYTES) {
        return {
          contents: [
            {
              uri,
              mimeType: "text/plain",
              text:
                att.textContent && att.textContent.trim().length > 0
                  ? `${att.textContent}\n\n[Lampiran biner "${att.filename}" (${Math.round(att.sizeBytes / 1024)} KB) melebihi batas blob inline MCP; unduh melalui /api/designkit/projects/${projectId}/comments/attachments/${att.id}]`
                  : `Lampiran "${att.filename}" (${att.mimeType}, ${Math.round(att.sizeBytes / 1024)} KB) terlalu besar untuk blob inline MCP (> 3.2 MB base64). Unduh melalui endpoint terautentikasi: /api/designkit/projects/${projectId}/comments/attachments/${att.id}`,
            },
          ],
        };
      }
      if (att.textContent && att.kind === "document") {
        // Also keeps MCP SDK ReadResourceResult union schema clean when both text & blob exist (P2-8)
        return {
          contents: [
            { uri, mimeType: "text/plain", text: att.textContent },
            { uri, mimeType: att.mimeType, blob: att.dataBase64 },
          ],
        };
      }
      return {
        contents: [
          {
            uri,
            mimeType: att.mimeType,
            blob: att.dataBase64,
          },
        ],
      };
    }
    return {
      contents: [
        { uri, mimeType: att.mimeType, text: att.textContent ?? "" },
      ],
    };
  }

  throw new McpResourceUserError(`Resource DesignKit tidak dikenali: ${uri}`);
}

