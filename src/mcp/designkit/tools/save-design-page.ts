import { assertAllowedDesignStage } from "@/core/design-state";
import { saveDesignPageTx } from "@/db/repositories/design-pages-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { auditPrototypeAndCrudLinks } from "@/design/prototype-audit";
import { sanitizeDesignHtml } from "@/design/sanitize";
import { saveDesignPageSchema } from "@/lib/schemas/design";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

export const saveDesignPageTool: McpToolDefinition<
  typeof saveDesignPageSchema
> = {
  name: "save_design_page",
  description:
    "Menyimpan HTML halaman desain (disanitasi allowlist, disuntik data-vk-id, di-lint L01-L38 termasuk Hard Gate & Craft Score, dan disimpan sebagai versi baru).",
  inputSchema: saveDesignPageSchema,
  fixHint:
    "Berikan project_id UUID, page_key yang ada di rencana, html (100..204800 karakter), dan summary (5..500 karakter).",
  example: {
    project_id: "<uuid>",
    page_key: "layar-kasir",
    html: `<style>
  .kasir-card { background: var(--vk-color-surface); border: var(--vk-card-border); border-radius: var(--vk-radius-md); padding: var(--vk-space-5); }
  .btn-bayar { background: var(--vk-color-primary); color: var(--vk-color-primary-contrast); border-radius: var(--vk-btn-radius); padding: var(--vk-space-3) var(--vk-space-5); cursor: pointer; transition: transform 140ms ease; }
  .btn-bayar:hover { opacity: 0.92; transform: var(--vk-btn-hover-transform); }
  .btn-bayar:active { transform: var(--vk-btn-active-transform); }
  .btn-bayar:focus-visible { outline: 2px solid var(--vk-color-accent); outline-offset: 2px; }
</style>
<main>
  <h1>Kasir Harian</h1>
  <section class="kasir-card">
    <p>Catat transaksi penjualan harian dengan cepat dan akurat sesuai stok toko.</p>
    <button type="button" class="btn-bayar" data-link="pembayaran">Proses Pembayaran</button>
  </section>
</main>`,
    summary: "Draft awal halaman kasir dengan daftar barang, kartu ringkasan, dan tombol bayar interaktif.",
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
      sandboxCode: input.sandbox_code,
    });

    if (!saved.ok) {
      if (saved.code === "SANDBOX_VALIDATION_FAILED") {
        return formatMcpError({
          code: "VALIDATION_FAILED",
          problem: saved.message,
          fix: 'Perbaiki TSX sandbox_code (hanya import ESM dari esm.sh/cdn.jsdelivr.net dan pastikan sandbox_mode="open_sandbox" aktif di Mode Bebas).',
        });
      }
      if (saved.code === "VALIDATION_FAILED") {
        return formatMcpError({
          code: "VALIDATION_FAILED",
          problem: saved.lint.errors.map((e) => `${e.rule}: ${e.message}`).join("\n"),
          fix: saved.lint.errors.map((e) => e.hint).join(" "),
        });
      }
      if (saved.code === "DESIGN_NOT_READY") {
        return formatMcpError({
          code: "DESIGN_NOT_READY",
          problem: "Desain untuk project ini belum dimulai oleh user di DesignKit.",
          fix: "Panggil get_design_status untuk memastikan status desain terlebih dahulu.",
        });
      }
      if (saved.code === "FORBIDDEN_STAGE") {
        return formatMcpError({
          code: "FORBIDDEN_STAGE",
          problem:
            saved.message ??
            "Halaman desain hanya bisa disimpan saat status proyek adalah building.",
          fix: "Panggil get_design_status untuk memeriksa tahap DesignKit saat ini.",
        });
      }
      if (saved.code === "CONFLICT") {
        return formatMcpError({
          code: "CONFLICT",
          problem: saved.message,
          fix: "Minta user mengklik Minta revisi pada halaman tersebut atau pilih halaman lain via get_next_design_work.",
        });
      }
      return formatMcpError({
        code: saved.code,
        problem: `Halaman "${input.page_key}" tidak ditemukan pada rencana desain.`,
        fix: "Panggil get_design_status untuk melihat daftar page_key yang valid.",
      });
    }

    const warnCount = saved.lint.warnings.length;
    const sanitizedForAudit = sanitizeDesignHtml(input.html);
    const prototypeAudit = auditPrototypeAndCrudLinks(
      sanitizedForAudit.html,
      summary.pages,
    );
    const nextSteps: string[] = [];
    const craftScore = saved.lint.craftScore;
    if (warnCount > 0) {
      const p1Warnings = saved.lint.warnings.filter((w) => w.priority === "P1");
      if (p1Warnings.length > 0) {
        nextSteps.push(
          `Prioritaskan memperbaiki ${p1Warnings.length} temuan P1 terlebih dahulu (${p1Warnings.map((w) => w.rule).join(", ")}), lalu temuan lainnya (${warnCount} total peringatan, Craft Score saat ini: ${craftScore ? `${craftScore.grade} ${craftScore.score}/100` : "-"}) dan panggil save_design_page lagi (maks. 2 putaran).`,
        );
      } else {
        nextSteps.push(
          `Perbaiki ${warnCount} peringatan lint di atas (Craft Score saat ini: ${craftScore ? `${craftScore.grade} ${craftScore.score}/100` : "-"}) lalu panggil save_design_page lagi (maks. 2 putaran, lalu lanjut meski ada warning ringan).`,
        );
      }
    }
    if (prototypeAudit.warnings.length > 0) {
      nextSteps.push(
        `Periksa catatan tautan prototipe / form modal CRUD (${prototypeAudit.warnings.length}): ${prototypeAudit.warnings[0]}`,
      );
    }
    if (saved.page.status === "revising") {
      nextSteps.push(
        "Jika sedang mengerjakan revisi komentar, panggil resolve_design_comment untuk setiap komentar yang sudah dikerjakan.",
      );
    }
    nextSteps.push("Setelah itu panggil get_next_design_work.");

    return formatMcpSuccess({
      summary: `Halaman "${input.page_key}" tersimpan sebagai versi ${saved.version} (Craft Score: ${craftScore ? `${craftScore.grade} ${craftScore.score}/100` : "-"}, ${warnCount} peringatan lint, ${prototypeAudit.warnings.length} catatan prototipe/modal).`,
      data: {
        page_key: input.page_key,
        version: saved.version,
        has_sandbox_code: Boolean(
          saved.page?.sandboxCode ??
            (typeof input.sandbox_code === "string" &&
              input.sandbox_code.trim().length > 0),
        ),
        craft_score: craftScore ?? null,
        lint: saved.lint,
        sanitized: saved.sanitized,
        prototype_audit: prototypeAudit,
      },
      nextSteps,
    });
  },
};

