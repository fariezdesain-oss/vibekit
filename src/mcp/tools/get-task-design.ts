import { buildMcpReferencePayload } from "@/core/design-references";
import { resolveDesignPagePlatform } from "@/core/design-state";
import { resolveDesignFoundationBySlug } from "@/db/repositories/design-foundations-repo";
import { getDesignPageWithVersions } from "@/db/repositories/design-pages-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { listDesignReferencesForProject } from "@/db/repositories/design-references-repo";
import { getProjectStructure } from "@/db/repositories/features-repo";
import { listCraftGuideResourceUris } from "@/design/craft-guides";
import { buildResolvedDesignArtifacts } from "@/design/resolved-artifacts";
import {
  formatDesignUiStyleDisplayName,
  resolveEffectivePagePattern,
} from "@/design/styles/catalog";
import {
  buildDesignKitCssForTask,
  buildDesignMotionContractForTask,
  buildDesignPatternCssForPage,
  buildKitCssResourceUri,
  buildTaskCraftHandoff,
  hasWebgl3dStack,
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
      const include = new Set(
        input.include ??
          (input.page_key
            ? ["design_md", "tokens", "html", "motion"]
            : ["design_md", "tokens", "motion"]),
      );
      const summary = await getDesignProjectSummaryForUser(
        ctx.auth.userId,
        input.project_id,
        { includeHtml: false },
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

      const targetPageHasSandbox = Boolean(
        targetPage?.hasSandboxCode ?? targetPage?.sandboxCode,
      );
      let resolvedTargetHtml: string | null = targetPage?.html ?? null;
      let resolvedTargetSandboxCode: string | null =
        targetPage?.sandboxCode ?? null;
      if (targetPage && include.has("html")) {
        const pageDetail = await getDesignPageWithVersions(
          ctx.auth.userId,
          summary.project.id,
          targetPage.key,
        );
        if (pageDetail) {
          resolvedTargetHtml = pageDetail.html;
          resolvedTargetSandboxCode =
            pageDetail.sandboxCode ?? resolvedTargetSandboxCode;
        }
      }

      const motionContract = include.has("motion")
        ? buildDesignMotionContractForTask({
            uiStyle: uiStyleSelection,
            effectLevel,
            enabledPlugins: summary.design.tokensOverride?.enabledPlugins ?? null,
          })
        : undefined;
      const projectPatternCss = include.has("motion")
        ? buildDesignPatternCssForPage({
            uiStyle: uiStyleSelection,
            tokensOverride: summary.design.tokensOverride,
          })
        : undefined;
      const kitCssResourceUri = isCustomStyle
        ? null
        : buildKitCssResourceUri(summary.project.id);
      const guideResourceUris = listCraftGuideResourceUris();
      const kitCssBundle = include.has("kit_css")
        ? buildDesignKitCssForTask({
            uiStyle: uiStyleSelection,
            platform: summary.design.platform,
            tokens,
            hasCustomPalette: Boolean(
              foundation || summary.design.tokensOverride?.customPalette,
            ),
            hasPrimaryOverride: Boolean(summary.design.tokensOverride?.primary),
            radiusPreset: summary.design.tokensOverride?.radiusPreset,
          })
        : undefined;
      const targetPageHandoff = targetPage
        ? buildTaskCraftHandoff({
            uiStyle: uiStyleSelection,
            tokensOverride: summary.design.tokensOverride,
            page: {
              key: targetPage.key,
              title: targetPage.title,
              route: targetPage.route,
              purpose: targetPage.purpose,
              lint: targetPage.lint ?? null,
            },
            language: summary.project.language,
          })
        : undefined;
      const refPayload = include.has("references")
        ? buildMcpReferencePayload(references)
        : null;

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
          design_read: summary.design.tokensOverride?.designRead ?? null,
          custom_palette: summary.design.tokensOverride?.customPalette ?? null,
          kit_css_resource_uri: kitCssResourceUri,
          guide_resource_uris: guideResourceUris,
          typography: activeTypography,
          shared_css: summary.design.tokensOverride?.sharedCss ?? null,
          enabled_plugins: summary.design.tokensOverride?.enabledPlugins ?? [],
          sandbox_mode:
            isCustomStyle &&
            summary.design.tokensOverride?.sandboxMode === "open_sandbox"
              ? "open_sandbox"
              : "standard",
          sandbox_dependencies:
            summary.design.tokensOverride?.sandboxDependencies ?? null,
          status: summary.design.status,
          pages: summary.pages.map((p) => {
            const pPat = resolveEffectivePagePattern({
              uiStyle: uiStyleSelection,
              tokensOverride: summary.design!.tokensOverride,
              pageKey: p.key,
            });
            const pageHandoff = buildTaskCraftHandoff({
              uiStyle: uiStyleSelection,
              tokensOverride: summary.design!.tokensOverride,
              page: {
                key: p.key,
                title: p.title,
                route: p.route,
                purpose: p.purpose,
                lint: p.lint ?? null,
              },
              language: summary.project.language,
            });
            const isTargetPage = Boolean(targetPage && p.key === targetPage.key);
            const pagePatternCss =
              include.has("motion") &&
              pPat.source === "page" &&
              (!targetPage || isTargetPage)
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
              surface_mode: pageHandoff.surface_mode,
              craft_score: pageHandoff.craft_score,
              sections: p.sections,
              states: p.states,
              status: p.status,
              version: p.version,
              has_sandbox_code: Boolean(p.hasSandboxCode ?? p.sandboxCode),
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
          ...(include.has("kit_css") ? { kit_css: kitCssBundle ?? null } : {}),
          ...(refPayload ? { references: refPayload.items } : {}),
          ...(targetPage && targetPageHandoff
            ? {
                craft_checklist: targetPageHandoff.craft_checklist,
                page: {
                  key: targetPage.key,
                  title: targetPage.title,
                  route: targetPage.route,
                  platform: resolveDesignPagePlatform(
                    targetPage.platform,
                    summary.design.platform,
                  ),
                  surface_mode: targetPageHandoff.surface_mode,
                  craft_score: targetPageHandoff.craft_score,
                  sections: targetPage.sections,
                  states: targetPage.states,
                  status: targetPage.status,
                  version: targetPage.version,
                  has_sandbox_code: Boolean(
                    resolvedTargetSandboxCode ?? targetPageHasSandbox,
                  ),
                  ...(include.has("html")
                    ? {
                        html: resolvedTargetHtml ?? "",
                        ...(resolvedTargetSandboxCode
                          ? { sandbox_code: resolvedTargetSandboxCode }
                          : {}),
                      }
                    : {}),
                },
              }
            : {}),
        },
        nextSteps: [
          summary.design.platform === "mobile"
            ? `Gunakan DESIGN.md, token --vk-*, sections/states, serta struktur layar di atas untuk menerjemahkan UI ke komponen native React Native / Expo (mis. lucide-react-native & react-native-reanimated yang menghormati reduced-motion) alih-alih menyalin HTML mentah; pertahankan Style DNA ${formatDesignUiStyleDisplayName(uiStyleSelection)}.`
            : isCustomStyle
              ? "Gunakan DESIGN.md, token --vk-*, shared_css, motion_stack (gsap + motion + lenis + lucide-react), dan struktur HTML di atas sebagai acuan implementasi UI atau pembuatan task dengan design_page_key. Untuk Web React Mode Bebas (kecuali PRD/template menetapkan stack lain), bangun komponen bergaya shadcn/ui setara kualitas Figma dan baca vibekit://designkit/craft-guides/motion untuk memasang primitif MotionProvider, SplitWordsHeading, RevealCard, serta RevealSection."
              : `Gunakan DESIGN.md, token --vk-*, shared_css, pattern_css, motion_stack (${motionContract?.packages.join(" + ") ?? "gsap + motion + lenis"} + motion_css), serta sections/states/HTML di atas sebagai acuan task & implementasi. Pertahankan Style DNA ${formatDesignUiStyleDisplayName(uiStyleSelection)} setara kualitas Figma dan baca vibekit://designkit/craft-guides/motion untuk memasang primitif MotionProvider, SplitWordsHeading, RevealCard, serta RevealSection.`,
          ...(hasWebgl3dStack(summary.design.tokensOverride?.sandboxDependencies)
            ? [
                `Proyek menggunakan stack 3D WebGL: baca ${guideResourceUris["webgl-3d"]}, bungkus scene Three.js dalam komponen "use client" dengan next/dynamic(() => import(...), { ssr: false }), dan salin aset .glb dari ZIP assets/<slug>.glb ke public/models/<slug>.glb.`,
              ]
            : []),
        ],
        ...(refPayload && refPayload.imageBlocks.length > 0
          ? { extraContent: refPayload.imageBlocks }
          : {}),
      });
    },
  };
