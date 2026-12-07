import { assertAllowedDesignStage } from "@/core/design-state";
import { resolveDesignFoundationBySlug } from "@/db/repositories/design-foundations-repo";
import {
  getDesignProjectSummaryForUser,
  updateDesignSetupTx,
  type DesignTokenClearFlags,
} from "@/db/repositories/design-projects-repo";
import { listDesignReferencesForProject } from "@/db/repositories/design-references-repo";
import { getProjectStructure } from "@/db/repositories/features-repo";
import { listProjectAttachmentsForProject } from "@/db/repositories/project-attachments-repo";
import { buildResolvedDesignArtifacts } from "@/design/resolved-artifacts";
import { extractCssClassNames } from "@/design/sanitize";
import { extractPrimaryFontName } from "@/design/typography";
import {
  updateDesignTokensSchema,
  type DesignTokensOverride,
} from "@/lib/schemas/design";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

export const updateDesignTokensTool: McpToolDefinition<
  typeof updateDesignTokensSchema
> = {
  name: "update_design_tokens",
  description:
    "Memperbarui token visual global proyek (palet warna, mode terang/gelap, tipografi, radius, tingkat efek, atau shared_css) secara realtime untuk seluruh Canvas, Acuan Gaya Desain, DESIGN.md, dan handoff Task tanpa mengubah platform atau gaya UI/UX.",
  inputSchema: updateDesignTokensSchema,
  fixHint:
    "Berikan project_id UUID dan minimal satu field token visual (foundation_slug, custom_palette, primary, color_mode, typography, radius_preset, effect_level, atau shared_css).",
  example: {
    project_id: "<uuid>",
    custom_palette: {
      name: "Teal Modern",
      mode: "light",
      bg: "#F8FAFC",
      surface: "#FFFFFF",
      text: "#0F172A",
      primary: "#0F766E",
      accent: "#0D9488",
    },
    typography: {
      display: "Plus Jakarta Sans",
      body: "Inter",
      mono: "JetBrains Mono",
    },
  },
  async execute(input, ctx) {
    const summary = await getDesignProjectSummaryForUser(
      ctx.auth.userId,
      input.project_id,
      { includeHtml: false },
    );
    if (!summary) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Project "${input.project_id}" tidak ditemukan.`,
        fix: "Periksa project_id melalui MCP VibeKit (list_projects).",
      });
    }

    const stageCheck = assertAllowedDesignStage(
      summary.design?.status ?? "not_started",
      "update_design_tokens",
    );
    if (!stageCheck.allowed) {
      return formatMcpError({
        code: stageCheck.code,
        problem: stageCheck.problem,
        fix: stageCheck.fix,
      });
    }

    const tokensOverridePatch: DesignTokensOverride = {};
    const clearTokens: DesignTokenClearFlags = {};

    if (input.primary === null) {
      clearTokens.primary = true;
    } else if (input.primary !== undefined) {
      tokensOverridePatch.primary = input.primary;
    }

    if (input.custom_palette === null) {
      clearTokens.customPalette = true;
    } else if (input.custom_palette !== undefined) {
      tokensOverridePatch.customPalette = input.custom_palette;
      if (input.color_mode === undefined && input.custom_palette.mode) {
        tokensOverridePatch.colorMode = input.custom_palette.mode;
      }
    }

    if (input.color_mode !== undefined) {
      tokensOverridePatch.colorMode = input.color_mode;
    }

    if (input.typography === null) {
      clearTokens.typography = true;
    } else if (input.typography !== undefined) {
      tokensOverridePatch.typography = input.typography;
    }

    if (input.radius_preset !== undefined) {
      tokensOverridePatch.radiusPreset = input.radius_preset;
    }

    if (input.effect_level !== undefined) {
      tokensOverridePatch.effectLevel = input.effect_level;
    }

    if (input.shared_css === null) {
      clearTokens.sharedCss = true;
    } else if (input.shared_css !== undefined) {
      if (input.shared_css.trim().length === 0) {
        clearTokens.sharedCss = true;
      } else {
        tokensOverridePatch.sharedCss = input.shared_css;
      }
    }

    if (input.enabled_plugins === null) {
      clearTokens.enabledPlugins = true;
    } else if (input.enabled_plugins !== undefined) {
      tokensOverridePatch.enabledPlugins = input.enabled_plugins;
    }

    if (input.sandbox_mode !== undefined) {
      tokensOverridePatch.sandboxMode = input.sandbox_mode;
    }

    if (input.sandbox_dependencies === null) {
      clearTokens.sandboxDependencies = true;
    } else if (input.sandbox_dependencies !== undefined) {
      tokensOverridePatch.sandboxDependencies = input.sandbox_dependencies;
    }

    const hasPatch = Object.keys(tokensOverridePatch).length > 0;
    const hasClears = Object.values(clearTokens).some(Boolean);

    const updated = await updateDesignSetupTx({
      userId: ctx.auth.userId,
      projectId: summary.project.id,
      foundationSlug: input.foundation_slug,
      tokensOverride: hasPatch ? tokensOverridePatch : undefined,
      allowedStatuses: ["plan_ready", "building"],
      clearTokens: hasClears ? clearTokens : undefined,
    });

    if (!updated.ok) {
      return formatMcpError({
        code: updated.code,
        problem: updated.message,
        fix:
          updated.code === "FORBIDDEN_STAGE"
            ? 'Pastikan status DesignKit adalah "plan_ready" atau "building" (gunakan "Lanjutkan revisi" bila sudah done).'
            : "Periksa slug palet warna, format hex #RRGGBB, dan rasio kontras warna primary sebelum memanggil ulang update_design_tokens.",
        example: updateDesignTokensTool.example,
      });
    }

    const design = updated.design;
    const [foundation, structureData, references, ideaAttachments] =
      await Promise.all([
        design.foundationSlug
          ? resolveDesignFoundationBySlug(design.foundationSlug)
          : Promise.resolve(null),
        getProjectStructure(ctx.auth.userId, summary.project.id),
        listDesignReferencesForProject(ctx.auth.userId, summary.project.id),
        listProjectAttachmentsForProject(ctx.auth.userId, summary.project.id),
      ]);

    const artifacts = buildResolvedDesignArtifacts({
      projectTitle: summary.project.title,
      platform: design.platform,
      foundation,
      uiStyle: design.uiStyle,
      tokensOverride: design.tokensOverride,
      featureNames: (structureData?.features ?? []).map((f) => f.title),
      pages: summary.pages,
      userBrief: design.userBrief,
      references: [...references, ...ideaAttachments],
      designNotes: design.designNotes,
    });

    const sharedCss = design.tokensOverride?.sharedCss ?? null;
    const sharedCssClasses = sharedCss ? extractCssClassNames(sharedCss) : [];
    const activeTypography = {
      display: extractPrimaryFontName(
        artifacts.tokens.font.display,
        artifacts.isCustomStyle
          ? "Plus Jakarta Sans"
          : artifacts.styleDef.fontDisplayName,
      ),
      body: extractPrimaryFontName(artifacts.tokens.font.body, "Inter"),
      mono: extractPrimaryFontName(
        artifacts.tokens.font.mono,
        "JetBrains Mono",
      ),
    };
    const foundationName =
      foundation?.name ??
      design.tokensOverride?.customPalette?.name ??
      (design.tokensOverride?.customPalette
        ? "Palet Kustom Referensi"
        : artifacts.isCustomStyle
          ? "Bebas (Ikuti Referensi)"
          : "Warna Asli Gaya");

    const staleTaskKeys = updated.staleTaskKeys ?? [];
    const isEn = summary.project.language === "en";
    const nextSteps = isEn
      ? [
          "Global design tokens, DESIGN.md, Acuan Gaya Desain, and Canvas frames have been synchronized automatically.",
          "Pages using var(--vk-*) and shared_css classes reflect the new theme immediately; only re-save pages via save_design_page if any page still has hardcoded hex overrides.",
          ...(staleTaskKeys.length > 0
            ? [
                `${staleTaskKeys.length} active/completed task(s) (${staleTaskKeys.join(", ")}) were marked design_stale so coding agents re-sync with the updated tokens.`,
              ]
            : []),
        ]
      : [
          "Token desain global, DESIGN.md, modal Acuan Gaya Desain, dan seluruh layar Canvas otomatis tersinkronisasi.",
          "Halaman yang memakai token var(--vk-*) dan kelas shared_css langsung mengikuti tema baru; Anda cukup memanggil save_design_page pada halaman yang masih memiliki override warna hex hardcoded atau butuh penyesuaian struktur.",
          ...(staleTaskKeys.length > 0
            ? [
                `${staleTaskKeys.length} task aktif/selesai (${staleTaskKeys.join(", ")}) otomatis ditandai design_stale agar diselaraskan ulang pada fase coding.`,
              ]
            : []),
        ];

    return formatMcpSuccess({
      summary: `Token desain global diperbarui (Palet: ${foundationName} · Mode: ${artifacts.tokens.mode} · Font: ${activeTypography.display}).`,
      data: {
        foundation_slug: design.foundationSlug,
        foundation_name: foundationName,
        color_mode: artifacts.tokens.mode,
        resolved_colors: artifacts.tokens.color,
        typography: activeTypography,
        radius: artifacts.tokens.radius,
        effect_level: artifacts.effectLevel,
        css_variables: artifacts.cssVariables,
        shared_css_classes: sharedCssClasses,
        enabled_plugins: design.tokensOverride?.enabledPlugins ?? [],
        sandbox_mode: design.tokensOverride?.sandboxMode ?? "standard",
        sandbox_dependencies:
          design.tokensOverride?.sandboxDependencies ?? null,
        stale_task_keys: staleTaskKeys,
      },
      nextSteps,
    });
  },
};

