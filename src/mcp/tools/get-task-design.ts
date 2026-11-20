import { resolveDesignFoundationBySlug } from "@/db/repositories/design-foundations-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { generateDesignMd } from "@/design/design-md";
import { resolveDesignUiStyleBySlug } from "@/design/styles/catalog";
import { renderCssVariables, resolveDesignTokens } from "@/design/tokens";
import { getTaskDesignSchema } from "@/lib/schemas/design";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

export const getTaskDesignTool: McpToolDefinition<typeof getTaskDesignSchema> =
  {
    name: "get_task_design",
    description:
      "Membaca konteks desain DesignKit (read-only) untuk keperluan pembuatan dan implementasi task UI di VibeKit.",
    inputSchema: getTaskDesignSchema,
    fixHint: "Berikan project_id UUID, opsional page_key dan include.",
    example: { project_id: "<uuid>", page_key: "layar-kasir" },
    async execute(input, ctx) {
      const summary = await getDesignProjectSummaryForUser(
        ctx.auth.userId,
        input.project_id,
      );
      if (!summary || !summary.design) {
        return formatMcpError({
          code: "NOT_FOUND",
          problem: "Desain belum dimulai untuk project ini.",
          fix: "Minta user memulai desain di DesignKit atau lanjutkan membuat task tanpa design_page_key.",
        });
      }

      const foundation = await resolveDesignFoundationBySlug(
        summary.design.foundationSlug,
      );
      if (!foundation) {
        return formatMcpError({
          code: "NOT_FOUND",
          problem: "Fondasi desain tidak ditemukan.",
          fix: "Periksa pengaturan fondasi di DesignKit.",
        });
      }

      const styleDef = resolveDesignUiStyleBySlug(summary.design.uiStyle);
      const tokens = resolveDesignTokens(
        foundation,
        summary.design.tokensOverride,
        styleDef.slug,
      );
      const include = new Set(
        input.include ??
          (input.page_key ? ["design_md", "tokens", "html"] : ["design_md", "tokens"]),
      );

      const targetPage = input.page_key
        ? summary.pages.find((p) => p.key === input.page_key)
        : undefined;

      if (input.page_key && !targetPage) {
        return formatMcpError({
          code: "NOT_FOUND",
          problem: `Halaman desain "${input.page_key}" tidak ditemukan.`,
          fix: "Panggil get_task_design tanpa page_key untuk melihat daftar halaman yang tersedia.",
        });
      }

      return formatMcpSuccess({
        summary: targetPage
          ? `Konteks desain halaman "${targetPage.key}" (v${targetPage.version}) siap digunakan.`
          : `Ringkasan DesignKit (${summary.pages.length} halaman, status: ${summary.design.status}).`,
        data: {
          platform: summary.design.platform,
          foundation: foundation.slug,
          ui_style: styleDef.slug,
          ui_style_name: styleDef.name,
          status: summary.design.status,
          pages: summary.pages.map((p) => ({
            key: p.key,
            title: p.title,
            route: p.route,
            status: p.status,
            version: p.version,
          })),
          ...(include.has("design_md")
            ? {
                design_md: generateDesignMd({
                  projectTitle: summary.project.title,
                  platform: summary.design.platform,
                  foundation,
                  uiStyle: styleDef.slug,
                  tokens,
                  pages: summary.pages,
                  designNotes: summary.design.designNotes,
                }),
              }
            : {}),
          ...(include.has("tokens")
            ? {
                css_variables: renderCssVariables(
                  tokens,
                  summary.design.platform,
                  styleDef.slug,
                ),
              }
            : {}),
          ...(targetPage
            ? {
                page: {
                  key: targetPage.key,
                  title: targetPage.title,
                  route: targetPage.route,
                  sections: targetPage.sections,
                  states: targetPage.states,
                  status: targetPage.status,
                  version: targetPage.version,
                  ...(include.has("html") ? { html: targetPage.html ?? "" } : {}),
                },
              }
            : {}),
        },
        nextSteps: [
          "Gunakan DESIGN.md, token --vk-*, dan struktur HTML di atas sebagai acuan implementasi UI atau pembuatan task dengan design_page_key.",
        ],
      });
    },
  };

