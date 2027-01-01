import { buildMcpCommentAttachmentPayload } from "@/core/design-comment-attachments";
import { buildMcpMediaAssetPayload } from "@/core/design-media";
import { buildMcpReferencePayload } from "@/core/design-references";
import { buildMcpProjectAttachmentPayload } from "@/core/project-attachments";
import {
  assertAllowedDesignStage,
  resolveDesignPagePlatform,
} from "@/core/design-state";
import { resolveDesignFoundationBySlug } from "@/db/repositories/design-foundations-repo";
import { listDesignMediaAssetMetaForProject } from "@/db/repositories/design-media-repo";
import { claimNextDesignWorkTx } from "@/db/repositories/design-pages-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { listDesignReferencesForProject } from "@/db/repositories/design-references-repo";
import { getProjectStructure } from "@/db/repositories/features-repo";
import { listPrdForProject } from "@/db/repositories/prd-repo";
import { listProjectAttachmentsForProject } from "@/db/repositories/project-attachments-repo";
import {
  buildRevisionPresetGuidance,
  buildSurfaceModeGuidance,
  resolvePageSurfaceMode,
} from "@/design/craft-contract";
import { listCraftGuideResourceUris } from "@/design/craft-guides";
import { buildResolvedDesignArtifacts } from "@/design/resolved-artifacts";
import {
  buildPluginContractPromptLines,
  listDesignPlugins,
  normalizeDesignPluginIds,
} from "@/design/plugins/registry";
import { extractCssClassNames } from "@/design/sanitize";
import { buildDesignWorkContext } from "@/design/work-context";
import {
  resolveDesignUiStylePattern,
  resolveEffectivePagePattern,
} from "@/design/styles/catalog";
import { extractPrimaryFontName } from "@/design/typography";
import {
  buildCompactClassContract,
  buildCompactDnaSummary,
  buildCrudPatternsContract,
  buildEffectBudgetForStyle,
} from "@/design/styles/kit/contract";
import {
  buildCustomMotionStackContract,
  buildMotionStackContract,
} from "@/design/styles/kit/motion-stack";
import { resolveStyleKit, STYLE_KIT_VERSION } from "@/design/styles/kit/registry";
import { projectIdInputSchema } from "@/lib/schemas/project";
import {
  getDraftWorkNextSteps,
  getReviseWorkNextSteps,
} from "@/mcp/designkit/instructions";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

export const getNextDesignWorkTool: McpToolDefinition<
  typeof projectIdInputSchema
> = {
  name: "get_next_design_work",
  description:
    "Mengambil secara atomik 1 pekerjaan desain berikutnya: revisi halaman dengan komentar terbuka (prioritas utama) atau draft halaman planned berikutnya.",
  inputSchema: projectIdInputSchema,
  fixHint: "Berikan project_id UUID yang berstatus building di DesignKit.",
  example: { project_id: "<uuid>" },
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
        fix: "Periksa project_id melalui MCP VibeKit.",
      });
    }

    const stageCheck = assertAllowedDesignStage(
      summary.design?.status ?? "not_started",
      "get_next_design_work",
    );
    if (!stageCheck.allowed) {
      return formatMcpError({
        code: stageCheck.code,
        problem: stageCheck.problem,
        fix: stageCheck.fix,
      });
    }

    const [foundation, structureData, prdData, references, ideaAttachments, mediaAssets] =
      await Promise.all([
        summary.design?.foundationSlug
          ? resolveDesignFoundationBySlug(summary.design.foundationSlug)
          : Promise.resolve(null),
        getProjectStructure(ctx.auth.userId, summary.project.id),
        listPrdForProject(ctx.auth.userId, summary.project.id, {
          includeRevisions: false,
        }),
        listDesignReferencesForProject(ctx.auth.userId, summary.project.id),
        listProjectAttachmentsForProject(ctx.auth.userId, summary.project.id),
        listDesignMediaAssetMetaForProject(ctx.auth.userId, summary.project.id),
      ]);
    if (summary.design?.foundationSlug && !foundation) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Palet warna desain "${summary.design.foundationSlug}" tidak ditemukan.`,
        fix: "Pilih ulang palet warna desain di halaman DesignKit.",
      });
    }

    const claimed = await claimNextDesignWorkTx(
      ctx.auth.userId,
      summary.project.id,
    );
    const referencePayload = buildMcpReferencePayload(references);
    const ideaAttachmentPayload = buildMcpProjectAttachmentPayload(
      ideaAttachments,
      { source: "idea" },
    );
    const mergedReferences = [
      ...referencePayload.items.map((item) => ({
        ...item,
        source: "designkit" as const,
      })),
      ...ideaAttachmentPayload.items,
    ];
    const mergedRefImageBlocks = [
      ...referencePayload.imageBlocks,
      ...ideaAttachmentPayload.imageBlocks,
    ].slice(0, 6);
    const artifacts = buildResolvedDesignArtifacts({
      projectTitle: summary.project.title,
      platform: summary.design?.platform ?? "web",
      foundation,
      uiStyle: summary.design?.uiStyle,
      tokensOverride: summary.design?.tokensOverride,
      featureNames: (structureData?.features ?? []).map((f) => f.title),
      pages: summary.pages,
      userBrief: summary.design?.userBrief,
      references: [...references, ...ideaAttachments],
      designNotes: summary.design?.designNotes,
    });
    const {
      isCustomStyle,
      styleDef: uiStyleDef,
      activePattern,
      defaultPatternTone,
      effectLevel: effectiveEffectLevel,
      tokens: resolvedTokens,
    } = artifacts;
    const styleKit = isCustomStyle ? null : resolveStyleKit(uiStyleDef.slug);
    const customPalette = summary.design?.tokensOverride?.customPalette ?? null;
    const sharedCss = summary.design?.tokensOverride?.sharedCss ?? null;
    const enabledPlugins = normalizeDesignPluginIds(
      summary.design?.tokensOverride?.enabledPlugins,
    );
    const activePlugins = listDesignPlugins().filter((p) =>
      enabledPlugins.includes(p.id),
    );
    const sandboxMode =
      isCustomStyle &&
      summary.design?.tokensOverride?.sandboxMode === "open_sandbox"
        ? "open_sandbox"
        : "standard";
    const sharedCssClasses = sharedCss ? extractCssClassNames(sharedCss) : [];
    const activeTypography = {
      display: extractPrimaryFontName(
        resolvedTokens.font.display,
        isCustomStyle ? "Plus Jakarta Sans" : uiStyleDef.fontDisplayName,
      ),
      body: extractPrimaryFontName(resolvedTokens.font.body, "Inter"),
      mono: extractPrimaryFontName(resolvedTokens.font.mono, "JetBrains Mono"),
    };
    const patternCombo = isCustomStyle
      ? []
      : (summary.design?.tokensOverride?.backgroundPatternCombo ?? []).map(
          (entry) => ({
            ...resolveDesignUiStylePattern(uiStyleDef.slug, entry.pattern),
            tone: entry.tone,
          }),
        );
    const projectPlatform = summary.design?.platform ?? "web";
    const designBrief = {
      platform: projectPlatform,
      available_pages: summary.pages.map((p) => ({
        key: p.key,
        title: p.title,
        route: p.route,
        platform: resolveDesignPagePlatform(p.platform, projectPlatform),
        status: p.status,
      })),
      using_style_native_palette: !foundation && !customPalette,
      custom_palette: customPalette,
      typography: activeTypography,
      shared_css: sharedCss,
      shared_css_classes: sharedCssClasses,
      enabled_plugins: activePlugins.map((p) => ({
        id: p.id,
        name: p.name,
        directives: p.directives,
        example_markup: p.exampleMarkup,
      })),
      plugin_contract: buildPluginContractPromptLines(
        enabledPlugins,
        summary.project.language,
      ),
      sandbox_mode: sandboxMode,
      sandbox_dependencies:
        sandboxMode === "open_sandbox"
          ? (summary.design?.tokensOverride?.sandboxDependencies ?? {})
          : null,
      background_pattern: activePattern,
      background_pattern_tone: defaultPatternTone,
      background_pattern_combo: patternCombo,
      user_brief: summary.design?.userBrief ?? null,
      references: mergedReferences,
      color_palette: foundation
        ? {
            slug: foundation.slug,
            name: foundation.name,
            mode: resolvedTokens.mode,
          }
        : null,
      foundation: {
        slug: foundation?.slug ?? null,
        name:
          foundation?.name ??
          customPalette?.name ??
          (customPalette
            ? "Palet Kustom Referensi"
            : isCustomStyle
              ? "Bebas (Ikuti Referensi)"
              : "Warna Asli Gaya"),
        mode: resolvedTokens.mode,
        font_display: activeTypography.display,
        font_stack_display: resolvedTokens.font.display,
      },
      resolved_colors: {
        bg: resolvedTokens.color.bg,
        surface: resolvedTokens.color.surface,
        surface_alt: resolvedTokens.color.surfaceAlt,
        text: resolvedTokens.color.text,
        primary: resolvedTokens.color.primary,
        primary_contrast: resolvedTokens.color.primaryContrast,
        accent: resolvedTokens.color.accent,
      },
      resolved_radius: resolvedTokens.radius,
      ui_style: isCustomStyle
        ? {
            number: 0,
            slug: "custom",
            name: "Bebas (Arahan & Referensi)",
            mode: "reference_driven",
            kit: null,
            motion_stack: buildCustomMotionStackContract(effectiveEffectLevel),
            reference_resource_uri: `vibekit://project/${summary.project.id}/design/style-reference`,
          }
        : {
            number: uiStyleDef.number,
            slug: uiStyleDef.slug,
            name: uiStyleDef.name,
            visual_traits: uiStyleDef.visualTraits,
            css_recipe: uiStyleDef.cssRecipe,
            button_recipe: uiStyleDef.buttonRecipe,
            anti_patterns: uiStyleDef.antiPatterns,
            kit: {
              version: STYLE_KIT_VERSION,
              dials: styleKit!.dials,
              icon_dialect: styleKit!.iconDialect,
              dna: buildCompactDnaSummary(uiStyleDef.slug),
              motion_stack: buildMotionStackContract(
                uiStyleDef.slug,
                effectiveEffectLevel,
              ),
              effect_budget: buildEffectBudgetForStyle(
                uiStyleDef.slug,
                effectiveEffectLevel,
              ),
              crud_patterns: buildCrudPatternsContract(uiStyleDef.slug),
              class_contract: buildCompactClassContract(uiStyleDef.slug),
              reference_resource_uri: `vibekit://project/${summary.project.id}/design/style-reference`,
            },
          },
      interactive_button_rule:
        'Semua tombol navigasi & submit pengalih halaman WAJIB mengarah ke halaman di available_pages (<button data-link="page_key">, <a href="#" data-link="page_key">, atau <form data-link="page_key">). Untuk aksi CRUD (Tambah/Ubah/Hapus), hubungkan pemicu ke #modal-tambah-..., #modal-ubah-..., dan #modal-hapus-... dengan .vk-modal/.vk-confirm terpisah.',
      background_shell_rule: isCustomStyle
        ? "Mode Bebas tidak mengunci pola latar <body> bawaan: root wrapper halaman (.app-shell, .auth-wrap, .vk-screen) bebas memakai background: var(--vk-color-bg), gradien, atau warna kustom sesuai arahan dan referensi user."
        : "Root wrapper halaman (min-height: 100vh/100dvh, .app-shell, .auth-wrap, .vk-screen) wajib memakai background: transparent agar pola latar <body> tidak tertutup warna solid.",
    };

    if (!claimed.ok) {
      if (claimed.code === "FORBIDDEN_STAGE" || claimed.code === "DESIGN_NOT_READY") {
        const check = assertAllowedDesignStage(
          claimed.code === "DESIGN_NOT_READY"
            ? "not_started"
            : claimed.currentStatus,
          "get_next_design_work",
        );
        if (!check.allowed) {
          return formatMcpError({
            code: check.code,
            problem: check.problem,
            fix: check.fix,
          });
        }
      }
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Project "${input.project_id}" tidak ditemukan.`,
        fix: "Periksa project_id melalui MCP VibeKit.",
      });
    }

    if (!claimed.work) {
      const designUrl = `${ctx.appBaseUrl}/designkit/p/${summary.project.id}`;
      return formatMcpSuccess({
        summary: `Tidak ada pekerjaan desain tertunda saat ini (${claimed.reason}).`,
        data: { work: null, reason: claimed.reason, design_url: designUrl },
        nextSteps:
          claimed.reason === "design_done"
            ? [
                `Semua halaman sudah disetujui! Minta user menekan "Selesaikan desain" di ${designUrl}.`,
              ]
            : [
                `Menunggu user meninjau, memberi komentar, atau menyetujui halaman di ${designUrl}. Jangan mengarang pekerjaan.`,
              ],
      });
    }

    const { type, page, comments } = claimed.work;
    const pagePlatform = resolveDesignPagePlatform(page.platform, projectPlatform);
    const pageSurfaceMode = resolvePageSurfaceMode({
      pageKey: page.key,
      explicitModes: summary.design?.tokensOverride?.pageSurfaceModes,
      page: {
        key: page.key,
        title: page.title,
        route: page.route,
        purpose: page.purpose,
      },
    });
    const craftChecklist = buildSurfaceModeGuidance(
      pageSurfaceMode,
      isCustomStyle,
      summary.project.language,
    );
    const craftGuideUris = listCraftGuideResourceUris();
    const workContext = buildDesignWorkContext({
      pageFeatureKeys: page.featureKeys,
      structureFeatures: structureData?.features ?? [],
      prdSections: prdData?.sections ?? [],
    });
    const workDesignBrief = {
      ...designBrief,
      page_platform: pagePlatform,
      page_surface_mode: pageSurfaceMode,
      design_read: summary.design?.tokensOverride?.designRead ?? null,
      media_assets: buildMcpMediaAssetPayload(mediaAssets),
    };
    const pagePattern = resolveEffectivePagePattern({
      uiStyle: isCustomStyle ? "custom" : uiStyleDef.slug,
      tokensOverride: summary.design?.tokensOverride,
      pageKey: page.key,
    });
    const pagePatternPayload = {
      id: pagePattern.pattern.id,
      label: pagePattern.pattern.label,
      css_class: pagePattern.pattern.cssClass,
      tone: pagePattern.tone,
      source: pagePattern.source,
    };
    if (type === "revise") {
      const presetGuidance = buildRevisionPresetGuidance(
        comments,
        summary.project.language,
      );
      const reviseCraftChecklist = [
        ...craftChecklist,
        ...presetGuidance.checklistItems,
      ];
      const claimedAttachments =
        "commentAttachments" in claimed.work &&
        Array.isArray(claimed.work.commentAttachments)
          ? claimed.work.commentAttachments
          : [];
      const attachmentPayload = buildMcpCommentAttachmentPayload(
        claimedAttachments,
        summary.project.id,
      );
      const MAX_REVISE_COMMENT_IMAGES = 6;
      const MAX_REVISE_TOTAL_IMAGES = 8;
      const commentExtraContent: Array<
        | { type: "text"; text: string }
        | { type: "image"; data: string; mimeType: string }
      > = [];
      for (const entry of attachmentPayload.imageEntries.slice(
        0,
        MAX_REVISE_COMMENT_IMAGES,
      )) {
        commentExtraContent.push({
          type: "text",
          text: `Lampiran gambar komentar ${entry.commentId}: ${entry.filename}`,
        });
        commentExtraContent.push(entry.imageBlock);
      }
      let includedImages = commentExtraContent.filter(
        (block) => block.type === "image",
      ).length;
      for (const block of mergedRefImageBlocks) {
        if (includedImages >= MAX_REVISE_TOTAL_IMAGES) break;
        commentExtraContent.push(block);
        includedImages += 1;
      }

      return formatMcpSuccess({
        summary: `Klaim revisi halaman "${page.key}" (${comments.length} komentar terbuka).`,
        data: {
          work: {
            type: "revise",
            design_brief: workDesignBrief,
            linked_features: workContext.linkedFeatures,
            relevant_prd: workContext.relevantPrd,
            craft_checklist: reviseCraftChecklist,
            detected_revision_presets: presetGuidance.detectedPresets,
            guide_resource_uris: craftGuideUris,
            page: {
              key: page.key,
              title: page.title,
              purpose: page.purpose,
              route: page.route,
              platform: pagePlatform,
              surface_mode: pageSurfaceMode,
              feature_keys: page.featureKeys,
              sections: page.sections,
              states: page.states,
              notes: page.notes,
              version: page.version,
              html: page.html ?? "",
              has_sandbox_code: Boolean(page.sandboxCode),
              ...(page.sandboxCode ? { sandbox_code: page.sandboxCode } : {}),
              background_pattern: pagePatternPayload,
            },
            comments: comments.map((c) => ({
              id: c.id,
              element: { vk_id: c.vkId, tag: c.tag, text: c.textSnippet },
              text: c.text,
              from_version: c.fromVersion,
              attachments: attachmentPayload.byCommentId.get(c.id) ?? [],
            })),
          },
        },
        nextSteps: getReviseWorkNextSteps(summary.project.language),
        extraContent:
          commentExtraContent.length > 0 ? commentExtraContent : undefined,
      });
    }

    return formatMcpSuccess({
      summary: `Klaim draft halaman "${page.key}" ("${page.title}").`,
      data: {
        work: {
          type: "draft",
          design_brief: workDesignBrief,
          linked_features: workContext.linkedFeatures,
          relevant_prd: workContext.relevantPrd,
          craft_checklist: craftChecklist,
          guide_resource_uris: craftGuideUris,
          page: {
            key: page.key,
            title: page.title,
            purpose: page.purpose,
            route: page.route,
            platform: pagePlatform,
            surface_mode: pageSurfaceMode,
            feature_keys: page.featureKeys,
            sections: page.sections,
            states: page.states,
            notes: page.notes,
            background_pattern: pagePatternPayload,
          },
        },
      },
      nextSteps: getDraftWorkNextSteps(summary.project.language, {
        isCustomStyle,
      }),
      extraContent:
        mergedRefImageBlocks.length > 0 ? mergedRefImageBlocks : undefined,
    });
  },
};

