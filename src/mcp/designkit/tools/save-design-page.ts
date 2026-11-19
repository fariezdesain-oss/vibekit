import { assertAllowedDesignStage } from "@/core/design-state";
import { saveDesignPageTx } from "@/db/repositories/design-pages-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { saveDesignPageSchema } from "@/lib/schemas/design";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

export const saveDesignPageTool: McpToolDefinition<
  typeof saveDesignPageSchema
> = {
  name: "save_design_page",
  description:
    "Menyimpan HTML halaman desain (disanitasi allowlist, disuntik data-vk-id, di-lint L01-L21, dan disimpan sebagai versi baru).",
  inputSchema: saveDesignPageSchema,
  fixHint:
    "Berikan project_id UUID, page_key yang ada di rencana, html (100..204800 karakter), dan summary (5..500 karakter).",
  example: {
    project_id: "<uuid>",
    page_key: "layar-kasir",
    html: '<main><h1>Kasir</h1><p>Catat transaksi penjualan harian dengan cepat dan akurat.</p></main>',
    summary: "Draft awal halaman kasir dengan daftar barang dan ringkasan belanja.",
  },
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
      "save_design_page",
    );
    if (!stageCheck.allowed) {
      return formatMcpError({
        code: stageCheck.code,
        problem: stageCheck.problem,
        fix: stageCheck.fix,
      });
    }

    const saved = await saveDesignPageTx({
      userId: ctx.auth.userId,
      projectId: summary.project.id,
      pageKey: input.page_key,
      rawHtml: input.html,
      summary: input.summary,
    });

    if (!saved.ok) {
      if (saved.code === "VALIDATION_FAILED") {
        return formatMcpError({
          code: "VALIDATION_FAILED",
          problem: saved.lint.errors.map((e) => `${e.rule}: ${e.message}`).join("\n"),
          fix: saved.lint.errors.map((e) => e.hint).join(" "),
        });
      }
      return formatMcpError({
        code: saved.code,
        problem: `Halaman "${input.page_key}" tidak ditemukan pada rencana desain.`,
        fix: "Panggil get_design_status untuk melihat daftar page_key yang valid.",
      });
    }

    const warnCount = saved.lint.warnings.length;
    const nextSteps: string[] = [];
    if (warnCount > 0) {
      nextSteps.push(
        `Perbaiki ${warnCount} peringatan lint di atas lalu panggil save_design_page lagi (maks. 2 putaran, lalu lanjut meski ada warning ringan).`,
      );
    }
    if (saved.page.status === "revising") {
      nextSteps.push(
        "Jika sedang mengerjakan revisi komentar, panggil resolve_design_comment untuk setiap komentar yang sudah dikerjakan.",
      );
    }
    nextSteps.push("Setelah itu panggil get_next_design_work.");

    return formatMcpSuccess({
      summary: `Halaman "${input.page_key}" tersimpan sebagai versi ${saved.version} (${warnCount} peringatan lint).`,
      data: {
        page_key: input.page_key,
        version: saved.version,
        lint: saved.lint,
        sanitized: saved.sanitized,
      },
      nextSteps,
    });
  },
};

