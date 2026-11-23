import { buildMcpReferencePayload } from "@/core/design-references";
import { assertAllowedDesignStage } from "@/core/design-state";
import { resolveDesignFoundationBySlug } from "@/db/repositories/design-foundations-repo";
import { claimNextDesignWorkTx } from "@/db/repositories/design-pages-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { listDesignReferencesForProject } from "@/db/repositories/design-references-repo";
import { resolveDesignUiStyleBySlug } from "@/design/styles/catalog";
import {
  buildCompactClassContract,
  buildCompactDnaSummary,
  buildCrudPatternsContract,
  buildEffectBudgetForStyle,
} from "@/design/styles/kit/contract";
import { buildMotionStackContract } from "@/design/styles/kit/motion-stack";
import { resolveStyleKit, STYLE_KIT_VERSION } from "@/design/styles/kit/registry";
import { resolveDesignTokens } from "@/design/tokens";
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

    const [foundation, claimed, references] = await Promise.all([
      summary.design
        ? resolveDesignFoundationBySlug(summary.design.foundationSlug)
        : Promise.resolve(null),
      claimNextDesignWorkTx(ctx.auth.userId, summary.project.id),
      listDesignReferencesForProject(ctx.auth.userId, summary.project.id),
    ]);
    const referencePayload = buildMcpReferencePayload(references);
    const uiStyleDef = resolveDesignUiStyleBySlug(summary.design?.uiStyle);
    const styleKit = resolveStyleKit(uiStyleDef.slug);
    const resolvedTokens = foundation
      ? resolveDesignTokens(
          foundation,
          summary.design?.tokensOverride,
          uiStyleDef.slug,
        )
      : null;
    const designBrief = {
      platform: summary.design?.platform ?? "web",
      user_brief: summary.design?.userBrief ?? null,
      references: referencePayload.items.map((item) => ({
        id: item.id,
        filename: item.filename,
        mime_type: item.mime_type,
        kind: item.kind,
        size_bytes: item.size_bytes,
        has_image_block: item.has_image_block,
      })),
      foundation: {
        slug: summary.design?.foundationSlug ?? "ramp",
        name: foundation?.name ?? summary.design?.foundationSlug ?? "Ramp",
        mode: resolvedTokens?.mode ?? foundation?.tokens.mode ?? "light",
        font_display: foundation?.fontDisplayName ?? "Inter",
        font_stack_display:
          resolvedTokens?.font.display ??
          foundation?.tokens.font.display ??
          "Inter, system-ui, sans-serif",
      },
      ...(resolvedTokens
        ? {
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
          }
        : {}),
      ui_style: {
        number: uiStyleDef.number,
        slug: uiStyleDef.slug,
        name: uiStyleDef.name,
        visual_traits: uiStyleDef.visualTraits,
        css_recipe: uiStyleDef.cssRecipe,
        button_recipe: uiStyleDef.buttonRecipe,
        anti_patterns: uiStyleDef.antiPatterns,
        kit: {
          version: STYLE_KIT_VERSION,
          dials: styleKit.dials,
          icon_dialect: styleKit.iconDialect,
          dna: buildCompactDnaSummary(uiStyleDef.slug),
          motion_stack: buildMotionStackContract(
            uiStyleDef.slug,
            summary.design?.tokensOverride?.effectLevel ?? "balanced",
          ),
          effect_budget: buildEffectBudgetForStyle(
            uiStyleDef.slug,
            summary.design?.tokensOverride?.effectLevel ?? "balanced",
          ),
          crud_patterns: buildCrudPatternsContract(uiStyleDef.slug),
          class_contract: buildCompactClassContract(uiStyleDef.slug),
          reference_resource_uri: `vibekit://project/${summary.project.id}/design/style-reference`,
        },
      },
      interactive_button_rule:
        'Semua aksi wajib berupa <button>, <input type="submit|button">, atau <a href="#" data-link="page_key"> lengkap dengan CSS :hover, :active, :focus-visible, :disabled.',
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
    if (type === "revise") {
      return formatMcpSuccess({
        summary: `Klaim revisi halaman "${page.key}" (${comments.length} komentar terbuka).`,
        data: {
          work: {
            type: "revise",
            design_brief: designBrief,
            page: {
              key: page.key,
              title: page.title,
              purpose: page.purpose,
              route: page.route,
              feature_keys: page.featureKeys,
              sections: page.sections,
              states: page.states,
              notes: page.notes,
              version: page.version,
              html: page.html ?? "",
            },
            comments: comments.map((c) => ({
              id: c.id,
              element: { vk_id: c.vkId, tag: c.tag, text: c.textSnippet },
              text: c.text,
              from_version: c.fromVersion,
            })),
          },
        },
        nextSteps: getReviseWorkNextSteps(summary.project.language),
      });
    }

    return formatMcpSuccess({
      summary: `Klaim draft halaman "${page.key}" ("${page.title}").`,
      data: {
        work: {
          type: "draft",
          design_brief: designBrief,
          page: {
            key: page.key,
            title: page.title,
            purpose: page.purpose,
            route: page.route,
            feature_keys: page.featureKeys,
            sections: page.sections,
            states: page.states,
            notes: page.notes,
          },
        },
      },
      nextSteps: getDraftWorkNextSteps(summary.project.language),
    });
  },
};

