import { buildMcpProjectAttachmentPayload } from "@/core/project-attachments";
import {
  getProjectAttachmentForUser,
  listProjectAttachmentsForProject,
} from "@/db/repositories/project-attachments-repo";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { getProjectAttachmentsSchema } from "@/lib/schemas/project-attachment";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

export const getProjectAttachmentsTool: McpToolDefinition<
  typeof getProjectAttachmentsSchema
> = {
  name: "get_project_attachments",
  description:
    "Membaca daftar, isi teks (hasil ekstrak PDF/DOCX/XLSX/MD/TXT/CSV/JSON/SQL), dan gambar multimodal dari file lampiran yang diunggah user saat input Ide.",
  inputSchema: getProjectAttachmentsSchema,
  fixHint: "Berikan project_id UUID yang valid, serta opsional attachment_id UUID.",
  example: { project_id: "<uuid>" },
  async execute(input, ctx) {
    const project = await getProjectForUser(ctx.auth.userId, input.project_id);
    if (!project) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Project "${input.project_id}" tidak ditemukan.`,
        fix: "Periksa project_id melalui list_projects.",
      });
    }

    let rows;
    if (input.attachment_id) {
      const single = await getProjectAttachmentForUser(
        ctx.auth.userId,
        project.id,
        input.attachment_id,
      );
      if (!single) {
        return formatMcpError({
          code: "NOT_FOUND",
          problem: `Lampiran "${input.attachment_id}" tidak ditemukan pada project ini.`,
          fix: "Panggil get_project_attachments tanpa attachment_id untuk melihat daftar lampiran yang tersedia.",
        });
      }
      rows = [single];
    } else {
      rows = await listProjectAttachmentsForProject(
        ctx.auth.userId,
        project.id,
      );
    }

    const payload = buildMcpProjectAttachmentPayload(rows, { source: "idea" });

    return formatMcpSuccess({
      summary:
        payload.items.length === 0
          ? `Project "${project.title}" belum memiliki file lampiran Ide.`
          : `Mengembalikan ${payload.items.length} file lampiran Ide untuk "${project.title}".`,
      data: {
        project_title: project.title,
        count: payload.items.length,
        attachments: payload.items,
      },
      nextSteps:
        payload.items.length === 0
          ? [
              "Lanjutkan menggunakan deskripsi ide, jawaban klarifikasi, dan dokumen PRD project.",
            ]
          : [
              "Gunakan informasi dari text_content dokumen dan blok gambar lampiran di atas sebagai acuan fitur, aturan bisnis, data contoh, maupun tampilan pada tahap aktif saat ini.",
            ],
      extraContent:
        payload.imageBlocks.length > 0 ? payload.imageBlocks : undefined,
    });
  },
};
