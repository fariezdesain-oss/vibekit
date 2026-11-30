import { buildMcpReferencePayload } from "@/core/design-references";
import { resolveDesignPagePlatform } from "@/core/design-state";
import { resolveDesignFoundationBySlug } from "@/db/repositories/design-foundations-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { listDesignReferencesForProject } from "@/db/repositories/design-references-repo";
import { getProjectStructure } from "@/db/repositories/features-repo";
import { buildResolvedDesignArtifacts } from "@/design/resolved-artifacts";
import {
  formatDesignUiStyleDisplayName,
  resolveEffectivePagePattern,
} from "@/design/styles/catalog";
import {
  buildDesignMotionContractForTask,
  buildDesignPatternCssForPage,
} from "@/design/task-handoff";
import { extractPrimaryFontName } from "@/design/typography";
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

      const [foundation, structureData, references] = await Promise.all([
        summary.design.foundationSlug
          ? resolveDesignFoundationBySlug(summary.design.foundationSlug)
          : Promise.resolve(null),
        getProjectStructure(ctx.auth.userId, summary.project.id),
        listDesignReferencesForProject(ctx.auth.userId, summary.project.id),
      ]);
      if (summary.design.foundationSlug && !foundation) {
        return formatMcpError({
          code: "NOT_FOUND",
          problem: "Palet warna desain tidak ditemukan.",
          fix: "Periksa pengaturan palet warna di DesignKit.",
        });
      }

      const artifacts = buildResolvedDesignArtifacts({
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
      const {
        isCustomStyle,
        uiStyleSelection,
        effectLevel,
        tokens,
        cssVariables,
        designMd,
      } = artifacts;
      const activeTypography = {
        display: extractPrimaryFontName(tokens.font.display, "Plus Jakarta Sans"),
        body: extractPrimaryFontName(tokens.font.body, "Inter"),
        mono: extractPrimaryFontName(tokens.font.mono, "JetBrains Mono"),
      };
      const include = new Set(
        input.include ??
          (input.page_key
            ? ["design_md", "tokens", "html", "motion"]
            : ["design_md", "tokens", "motion"]),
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

      const motionContract = include.has("motion")
        ? buildDesignMotionContractForTask({
            uiStyle: uiStyleSelection,
            effectLevel,
          })
        : undefined;
      const projectPatternCss = include.has("motion")
        ? buildDesignPatternCssForPage({
            uiStyle: uiStyleSelection,
            tokensOverride: summary.design.tokensOverride,
          })
        : undefined;

      return formatMcpSuccess({
        summary: targetPage
          ? `Konteks desain halaman "${targetPage.key}" (v${targetPage.version}) siap digunakan.`
          : `Ringkasan DesignKit (${summary.pages.length} halaman, status: ${summary.design.status}).`,
        data: {
          platform: summary.design.platform,
          foundation: foundation?.slug ?? null,
          color_palette: foundation?.slug ?? null,
          background_pattern:
            summary.design.tokensOverride?.backgroundPattern ?? "none",
          background_pattern_tone:
            summary.design.tokensOverride?.backgroundPatternTone ?? "neutral",
          background_pattern_combo:
            summary.design.tokensOverride?.backgroundPatternCombo ?? [],
          page_background_patterns:
            summary.design.tokensOverride?.pageBackgroundPatterns ?? {},
          ui_style: uiStyleSelection,
          ui_style_name: formatDesignUiStyleDisplayName(uiStyleSelection),
          is_custom_style: isCustomStyle,
          effect_level: effectLevel,
          custom_palette: summary.design.tokensOverride?.customPalette ?? null,
          typography: activeTypography,
          shared_css: summary.design.tokensOverride?.sharedCss ?? null,
          status: summary.design.status,
          pages: summary.pages.map((p) => {
            const pPat = resolveEffectivePagePattern({
              uiStyle: uiStyleSelection,
              tokensOverride: summary.design!.tokensOverride,
              pageKey: p.key,
            });
            const pagePatternCss = include.has("motion")
              ? buildDesignPatternCssForPage({
                  uiStyle: uiStyleSelection,
                  tokensOverride: summary.design!.tokensOverride,
                  pageKey: p.key,
                })
              : undefined;
            return {
              key: p.key,
              title: p.title,
              route: p.route,
              platform: resolveDesignPagePlatform(
                p.platform,
                summary.design!.platform,
              ),
              sections: p.sections,
              states: p.states,
              status: p.status,
              version: p.version,
              background_pattern: {
                id: pPat.pattern.id,
                label: pPat.pattern.label,
                css_class: pPat.pattern.cssClass,
                tone: pPat.tone,
                source: pPat.source,
                ...(pagePatternCss !== undefined
                  ? { css: pagePatternCss }
                  : {}),
              },
            };
          }),
          ...(include.has("design_md") ? { design_md: designMd } : {}),
          ...(include.has("tokens") ? { css_variables: cssVariables } : {}),
          ...(include.has("motion")
            ? {
                motion_stack: motionContract,
                pattern_css: projectPatternCss ?? null,
              }
            : {}),
          ...(include.has("references")
            ? { references: buildMcpReferencePayload(references).items }
            : {}),
          ...(targetPage
            ? {
                page: {
                  key: targetPage.key,
                  title: targetPage.title,
                  route: targetPage.route,
                  platform: resolveDesignPagePlatform(
                    targetPage.platform,
                    summary.design.platform,
                  ),
                  sections: targetPage.sections,
                  states: targetPage.states,
                  status: targetPage.status,
                  version: targetPage.version,
                  ...(include.has("html")
                    ? { html: targetPage.html ?? "" }
                    : {}),
                },
              }
            : {}),
        },
        nextSteps: [
          isCustomStyle
            ? "Gunakan DESIGN.md, token --vk-*, shared_css, dan struktur HTML di atas sebagai acuan implementasi UI atau pembuatan task dengan design_page_key. Untuk proyek Web React Mode Bebas (kecuali PRD/template menetapkan stack lain), bangun komponen bergaya shadcn/ui setara kualitas Figma memakai React Functional Components + TypeScript, Tailwind CSS, lucide-react, dan animasi framer-motion."
            : `Gunakan DESIGN.md, token --vk-*, shared_css, pattern_css, motion_stack (${motionContract?.packages.join(" + ") ?? "gsap + motion + lenis"} + motion_css), serta sections/states/HTML di atas sebagai acuan task & implementasi. Pertahankan Style DNA ${formatDesignUiStyleDisplayName(uiStyleSelection)} setara kualitas Figma; jangan menimpa gaya kit dengan framer-motion atau styling default shadcn/ui.`,
        ],
      });
    },
  };
