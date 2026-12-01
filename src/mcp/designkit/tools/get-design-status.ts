import { resolveDesignPagePlatform } from "@/core/design-state";
import { EMPTY_DESIGN_SYNC_STATE } from "@/core/sync-state";
import { resolveDesignFoundationBySlug } from "@/db/repositories/design-foundations-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import {
  DESIGN_UI_STYLES,
  isCustomDesignUiStyle,
  resolveDesignUiStyleBySlug,
} from "@/design/styles/catalog";
import { resolveDesignTokens } from "@/design/tokens";
import { extractPrimaryFontName } from "@/design/typography";
import { projectIdInputSchema } from "@/lib/schemas/project";
import {
  buildDesignSyncStep,
  buildUncoveredLaterPhaseStep,
} from "@/mcp/designkit/instructions";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

export const getDesignStatusTool: McpToolDefinition<
  typeof projectIdInputSchema
> = {
  name: "get_design_status",
  description:
    "Mengambil status desain terkini di DesignKit beserta daftar halaman, komentar terbuka, dan LANGKAH_BERIKUTNYA.",
  inputSchema: projectIdInputSchema,
  fixHint: "Berikan project_id berupa UUID yang valid.",
  example: { project_id: "11111111-1111-4111-8111-111111111111" },
  async execute(input, ctx) {
    const summary = await getDesignProjectSummaryForUser(
      ctx.auth.userId,
      input.project_id,
      { includeHtml: false },
    );
    if (!summary) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Project "${input.project_id}" tidak ditemukan atau bukan milik Anda.`,
        fix: "Periksa project_id melalui MCP VibeKit (list_projects).",
      });
    }

    const designUrl = `${ctx.appBaseUrl}/designkit/p/${summary.project.id}`;
    const isEn = summary.project.language === "en";

    if (!summary.prdComplete) {
      return formatMcpSuccess({
        summary: `PRD project "${summary.project.title}" belum lengkap (${summary.prdCompleteness.done.length}/7 bagian).`,
        data: {
          status: "not_started",
          prd_complete: false,
          prd_missing: summary.prdCompleteness.missing,
          platform: null,
          foundation: null,
          plan_approved: false,
          pages: [],
          counts: summary.counts,
        },
        nextSteps: isEn
          ? [
              `Ask the user to finish all 7 PRD sections in VibeKit first (missing: ${summary.prdCompleteness.missing.join(", ")}). Stop until the PRD is complete.`,
            ]
          : [
              `Minta user menyelesaikan seluruh 7 bagian PRD di VibeKit terlebih dahulu (belum ada: ${summary.prdCompleteness.missing.join(", ")}). Berhenti sampai PRD lengkap.`,
            ],
      });
    }

    if (!summary.design) {
      return formatMcpSuccess({
        summary: `Desain untuk "${summary.project.title}" belum dimulai.`,
        data: {
          status: "not_started",
          platform: null,
          foundation: null,
          plan_approved: false,
          pages: [],
          counts: summary.counts,
          design_url: designUrl,
        },
        nextSteps: isEn
          ? [
              `Ask the user to open ${designUrl}, pick Web/Mobile/Web+Mobile, leave Custom mode active (with brief & template/palette references) or pick 1 of ${DESIGN_UI_STYLES.length} UI/UX styles, and click "Mulai desain".`,
              "Wait until the user confirms they have started the design, then call get_design_status again.",
            ]
          : [
              `Minta user membuka ${designUrl}, memilih platform Web/Mobile/Web+Mobile, menggunakan Mode Bebas (isi arahan + lampiran gambar template/palet) atau memilih 1 dari ${DESIGN_UI_STYLES.length} gaya UI/UX resmi, lalu menekan tombol "Mulai desain".`,
              "Berhenti sampai user bilang sudah memulai desain, lalu panggil get_design_status lagi.",
            ],
      });
    }

    const isCustomStyle = isCustomDesignUiStyle(summary.design.uiStyle);
    const customPalette = summary.design.tokensOverride?.customPalette ?? null;
    const foundation = summary.design.foundationSlug
      ? await resolveDesignFoundationBySlug(summary.design.foundationSlug)
      : null;
    const foundationLabel =
      foundation?.name ??
      customPalette?.name ??
      (customPalette
        ? "Palet Kustom Referensi"
        : summary.design.foundationSlug ??
          (isCustomStyle ? "Bebas (Ikuti Referensi)" : "Warna Asli Gaya"));
    const styleDef = resolveDesignUiStyleBySlug(summary.design.uiStyle);
    const resolvedTokens = resolveDesignTokens(
      foundation,
      summary.design.tokensOverride,
      summary.design.uiStyle,
    );
    const activeTypography = {
      display: extractPrimaryFontName(
        resolvedTokens.font.display,
        isCustomStyle ? "Plus Jakarta Sans" : styleDef.fontDisplayName,
      ),
      body: extractPrimaryFontName(resolvedTokens.font.body, "Inter"),
      mono: extractPrimaryFontName(resolvedTokens.font.mono, "JetBrains Mono"),
    };
    const status = summary.design.status;
    let nextSteps: string[];
    if (status === "planning") {
      nextSteps = isEn
        ? [
            `Call get_design_context with project_id "${summary.project.id}".`,
            "Plan the pages/screens covering all Phase 1 features and call save_design_plan.",
          ]
        : [
            `Panggil get_design_context dengan project_id "${summary.project.id}".`,
            "Susun rencana halaman/layar yang mencakup seluruh fitur Fase 1, lalu panggil save_design_plan.",
          ];
    } else if (status === "plan_ready") {
      nextSteps = isEn
        ? [
            `Tell the user to review and approve the page plan at ${designUrl} ("Setujui rencana").`,
            "DO NOT draft any page until the user approves the plan.",
          ]
        : [
            `Beri tahu user untuk meninjau & menyetujui rencana halaman di ${designUrl} ("Setujui rencana").`,
            "JANGAN membuat halaman sebelum user menyetujui rencana.",
          ];
    } else if (status === "building") {
      nextSteps = isEn
        ? [
            `Call get_next_design_work with project_id "${summary.project.id}" and follow the returned draft/revise instructions.`,
          ]
        : [
            `Panggil get_next_design_work dengan project_id "${summary.project.id}" dan ikuti instruksi draft/revise yang dikembalikan.`,
          ];
    } else {
      nextSteps = isEn
        ? [
            "Design is complete! Ask the user to return to VibeKit and create implementation tasks with design_page_key via MCP vibekit.",
          ]
        : [
            "Desain selesai! Minta user kembali ke VibeKit agar agent VibeKit membuat task dengan design_page_key lewat MCP vibekit.",
          ];
    }

    const designSync = summary.designSync ?? EMPTY_DESIGN_SYNC_STATE;
    const finalNextSteps = [...nextSteps];
    if (designSync.needsSync) {
      finalNextSteps.unshift(
        buildDesignSyncStep({
          language: summary.project.language,
          designUrl,
          status,
          structureChanged: designSync.structureChangedSinceDesign,
          prdChanged: designSync.prdChangedSinceDesign,
          uncoveredPhase1Keys: designSync.uncoveredPhase1Features.map(
            (f) => f.key,
          ),
        }),
      );
    }
    const laterPhaseStep = buildUncoveredLaterPhaseStep(
      summary.project.language,
      designSync.uncoveredLaterPhaseFeatures,
      { designStatus: status },
    );
    if (laterPhaseStep) {
      finalNextSteps.push(laterPhaseStep);
    }

    return formatMcpSuccess({
      summary: isCustomStyle
        ? `Status DesignKit "${summary.project.title}": ${status} (Gaya: Bebas / Referensi · Palet: ${foundationLabel}).`
        : `Status DesignKit "${summary.project.title}": ${status} (Gaya: ${styleDef.number}. ${styleDef.name} · Palet: ${foundationLabel}).`,
      data: {
        status,
        platform: summary.design.platform,
        foundation: summary.design.foundationSlug,
        foundation_name: foundationLabel,
        color_palette: summary.design.foundationSlug,
        custom_palette: customPalette,
        typography: activeTypography,
        has_shared_css: Boolean(summary.design.tokensOverride?.sharedCss?.trim()),
        background_pattern: isCustomStyle
          ? "none"
          : (summary.design.tokensOverride?.backgroundPattern ?? "none"),
        ui_style: isCustomStyle
          ? {
              number: 0,
              slug: "custom",
              name: "Bebas (Arahan & Referensi)",
              category: "Custom / Reference-Driven",
            }
          : {
              number: styleDef.number,
              slug: styleDef.slug,
              name: styleDef.name,
              category: styleDef.category,
            },
        plan_approved: summary.design.planApprovedAt !== null,
        pages: summary.pages.map((p) => ({
          key: p.key,
          title: p.title,
          platform: resolveDesignPagePlatform(p.platform, summary.design!.platform),
          status: p.status,
          open_comments: p.openComments,
        })),
        counts: summary.counts,
        ...(designSync.needsSync
          ? {
              sync_required: {
                structure_changed: designSync.structureChangedSinceDesign,
                prd_changed: designSync.prdChangedSinceDesign,
                uncovered_phase1_features: designSync.uncoveredPhase1Features,
              },
            }
          : {}),
        ...(designSync.uncoveredLaterPhaseFeatures.length > 0
          ? {
              uncovered_later_phase_features:
                designSync.uncoveredLaterPhaseFeatures,
            }
          : {}),
        design_url: designUrl,
      },
      nextSteps: finalNextSteps,
    });
  },
};

