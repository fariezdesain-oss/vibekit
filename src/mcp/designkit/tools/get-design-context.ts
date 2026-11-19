import { assertAllowedDesignStage } from "@/core/design-state";
import { resolveDesignFoundationBySlug } from "@/db/repositories/design-foundations-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { getProjectStructure } from "@/db/repositories/features-repo";
import { listPrdForProject } from "@/db/repositories/prd-repo";
import { generateDesignMd } from "@/design/design-md";
import { renderCssVariables, resolveDesignTokens } from "@/design/tokens";
import { projectIdInputSchema } from "@/lib/schemas/project";
import {
  getHtmlContract,
  getPlanDesignNextSteps,
  getPlatformRules,
} from "@/mcp/designkit/instructions";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

export const getDesignContextTool: McpToolDefinition<
  typeof projectIdInputSchema
> = {
  name: "get_design_context",
  description:
    "Mengambil konteks lengkap untuk merancang UI: PRD terbaru, struktur fitur, token fondasi & variabel CSS, kontrak HTML, aturan platform, dan DESIGN.md dasar.",
  inputSchema: projectIdInputSchema,
  fixHint: "Berikan project_id UUID project yang sudah memulai desain di DesignKit.",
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
        fix: "Periksa project_id melalui MCP VibeKit (list_projects).",
      });
    }

    const stageCheck = assertAllowedDesignStage(
      summary.design?.status ?? "not_started",
      "get_design_context",
    );
    if (!stageCheck.allowed) {
      return formatMcpError({
        code: stageCheck.code,
        problem: stageCheck.problem,
        fix: stageCheck.fix,
      });
    }

    const design = summary.design!;
    const [foundation, prdData, structureData] = await Promise.all([
      resolveDesignFoundationBySlug(design.foundationSlug),
      listPrdForProject(ctx.auth.userId, summary.project.id),
      getProjectStructure(ctx.auth.userId, summary.project.id),
    ]);

    if (!foundation) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Fondasi desain "${design.foundationSlug}" tidak ditemukan.`,
        fix: "Pilih ulang fondasi desain di halaman DesignKit.",
      });
    }

    const tokens = resolveDesignTokens(foundation, design.tokensOverride);
    const cssVariables = renderCssVariables(tokens, design.platform);
    const prdMap = new Map(
      (prdData?.sections ?? []).map((s) => [s.section, s.content]),
    );

    const designMdBase = generateDesignMd({
      projectTitle: summary.project.title,
      platform: design.platform,
      foundation,
      tokens,
      pages: summary.pages,
      designNotes: design.designNotes,
    });

    return formatMcpSuccess({
      summary: `Konteks desain (${design.platform.toUpperCase()} · ${foundation.name}) siap digunakan.`,
      data: {
        platform: design.platform,
        foundation: {
          slug: foundation.slug,
          name: foundation.name,
          tokens,
          css_variables: cssVariables,
          rules_md: foundation.rulesMd,
        },
        prd: {
          overview: prdMap.get("overview") ?? "",
          requirements: prdMap.get("requirements") ?? "",
          core_features: prdMap.get("core_features") ?? "",
          user_flow: prdMap.get("user_flow") ?? "",
          tech_stack: prdMap.get("tech_stack") ?? "",
        },
        structure: {
          features: structureData?.features ?? [],
        },
        platform_rules: getPlatformRules(design.platform),
        html_contract: getHtmlContract(design.platform, summary.project.language),
        design_md_base: designMdBase,
      },
      nextSteps: getPlanDesignNextSteps(summary.project.language),
    });
  },
};

