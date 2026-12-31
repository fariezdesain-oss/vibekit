import { assertAllowedDesignStage } from "@/core/design-state";
import { saveDesignPlanTx } from "@/db/repositories/design-pages-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import {
  MAX_DESIGN_PAGES_BOTH,
  MAX_DESIGN_PAGES_MOBILE,
  MAX_DESIGN_PAGES_WEB,
  saveDesignPlanSchema,
} from "@/lib/schemas/design";
import { buildUncoveredLaterPhaseStep } from "@/mcp/designkit/instructions";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

export const saveDesignPlanTool: McpToolDefinition<
  typeof saveDesignPlanSchema
> = {
  name: "save_design_plan",
  description:
    `Menyimpan rencana daftar halaman/layar (1-${MAX_DESIGN_PAGES_WEB} Web, 1-${MAX_DESIGN_PAGES_MOBILE} Mobile, 1-${MAX_DESIGN_PAGES_BOTH} Both Web+Mobile) yang mencakup seluruh fitur Fase 1, serta opsional menyimpan custom_palette, pasangan font typography (display/body/mono), dan shared_css Master Components lintas halaman.`,
  inputSchema: saveDesignPlanSchema,
  fixHint:
    `Pastikan 1-${MAX_DESIGN_PAGES_WEB} halaman Web, 1-${MAX_DESIGN_PAGES_MOBILE} Mobile, atau 1-${MAX_DESIGN_PAGES_BOTH} Both (sertakan platform: "web" | "mobile" per halaman pada mode both), key kebab-case unik, semua feature_keys valid, dan semua fitur Fase 1 tercakup.`,
  example: {
    project_id: "<uuid>",
    pages: [
      {
        key: "layar-kasir",
        title: "Layar Kasir",
        purpose: "Mencatat transaksi penjualan harian dengan cepat.",
        route: "/kasir",
        feature_keys: ["layar-kasir"],
        sections: ["Header navigasi", "Pencarian barang", "Keranjang & bayar"],
        states: ["empty", "loading"],
      },
    ],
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
      "save_design_plan",
    );
    if (!stageCheck.allowed) {
      return formatMcpError({
        code: stageCheck.code,
        problem: stageCheck.problem,
        fix: stageCheck.fix,
      });
    }

    const saved = await saveDesignPlanTx({
      userId: ctx.auth.userId,
      projectId: summary.project.id,
      pages: input.pages,
      source: "mcp",
      customPalette: input.custom_palette,
      typography: input.typography,
      sharedCss: input.shared_css,
      designRead: input.design_read,
      enabledPlugins: input.enabled_plugins,
      sandboxMode: input.sandbox_mode,
      sandboxDependencies: input.sandbox_dependencies,
    });

    if (!saved.ok) {
      return formatMcpError({
        code: saved.code,
        problem: saved.errors.join("\n"),
        fix: "Perbaiki daftar halaman sesuai masalah di atas lalu panggil ulang save_design_plan.",
        example: saveDesignPlanTool.example,
      });
    }

    const designUrl = `${ctx.appBaseUrl}/designkit/p/${summary.project.id}`;
    const uncoveredLaterPhase = saved.uncoveredLaterPhaseFeatures ?? [];
    const laterPhaseStep = buildUncoveredLaterPhaseStep(
      summary.project.language,
      uncoveredLaterPhase,
    );
    const baseNextSteps =
      summary.project.language === "en"
        ? [
            `Tell the user to review and approve the plan at ${designUrl} ("Setujui rencana").`,
            "DO NOT draft any page until the user approves the plan and replies to continue.",
          ]
        : [
            `Beri tahu user untuk meninjau dan menyetujui rencana halaman di ${designUrl} ("Setujui rencana").`,
            "JANGAN membuat halaman sebelum user menyetujui rencana dan meminta lanjut.",
          ];

    return formatMcpSuccess({
      summary: `Rencana desain berisi ${saved.pages.length} halaman tersimpan (status: plan_ready).`,
      data: {
        page_count: saved.pages.length,
        status: saved.status,
        custom_palette_saved: saved.customPaletteSaved,
        typography_saved: saved.typographySaved,
        shared_css_saved: saved.sharedCssSaved,
        ...(uncoveredLaterPhase.length > 0
          ? { uncovered_later_phase_features: uncoveredLaterPhase }
          : {}),
        design_url: designUrl,
      },
      nextSteps: laterPhaseStep
        ? [laterPhaseStep, ...baseNextSteps]
        : baseNextSteps,
    });
  },
};

