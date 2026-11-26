import { assertAllowedStageForTool, stageAtLeast } from "@/core/state-machine";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { claimNextTaskTx } from "@/db/repositories/tasks-repo";
import { projectIdInputSchema } from "@/lib/schemas/project";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import {
  getImplementationLoopSteps,
  getImplementationRules,
  getNoNextTaskSteps,
  getWaitingDesignSteps,
} from "@/mcp/instructions";
import type { McpToolDefinition } from "@/mcp/types";

export function shouldApplyReactWebUiGuidance(
  platforms: readonly string[],
  designPlatform?: string | null,
): boolean {
  if (designPlatform === "mobile") return false;
  return platforms.length === 0 || platforms.includes("web");
}

export const getNextTaskTool: McpToolDefinition<typeof projectIdInputSchema> = {
  name: "get_next_task",
  description:
    "Mengambil secara atomik 1 task berikutnya yang siap dikerjakan (beserta konteks PRD, tech stack, dan aturan kerja).",
  inputSchema: projectIdInputSchema,
  fixHint: "Berikan project_id berupa UUID yang valid.",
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

    const stageCheck = assertAllowedStageForTool(
      project.stage,
      "get_next_task",
      {
        executionApproved:
          Boolean(project.executionApprovedAt) ||
          stageAtLeast(project.stage, "implementation"),
      },
    );
    if (!stageCheck.allowed) {
      return formatMcpError({
        code: stageCheck.code,
        problem: stageCheck.problem,
        fix: stageCheck.fix,
      });
    }

    const claimed = await claimNextTaskTx(ctx.auth.userId, project.id);
    if (!claimed.ok) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Project "${input.project_id}" tidak ditemukan.`,
        fix: "Periksa project_id melalui list_projects.",
      });
    }

    if (!claimed.task) {
      if (claimed.reason === "waiting_design") {
        const waitingPages = claimed.waitingPages ?? [];
        const designUrl = `${ctx.appBaseUrl}/designkit/p/${project.id}`;
        return formatMcpSuccess({
          summary: `Task UI menunggu persetujuan halaman desain (${waitingPages.join(", ")}).`,
          data: {
            task: null,
            reason: "waiting_design",
            waiting_pages: waitingPages,
          },
          nextSteps: getWaitingDesignSteps(
            project.language,
            waitingPages,
            designUrl,
          ),
        });
      }
      return formatMcpSuccess({
        summary: `Tidak ada task yang dapat diambil saat ini (${claimed.reason}).`,
        data: { task: null, reason: claimed.reason },
        nextSteps: getNoNextTaskSteps(project.language, claimed.reason),
      });
    }

    const rules = [...getImplementationRules(project.language)];
    if (claimed.context.design) {
      rules.push(
        "Implementasikan UI mengikuti desain: struktur, teks, urutan bagian, dan token dari DESIGN.md. Terjemahkan variabel --vk-* ke sistem styling proyek. Jangan menambah elemen yang tidak ada di desain tanpa alasan. Pratinjau desain adalah HTML; untuk Mobile (Expo) ikuti token dan struktur, bukan menyalin HTML mentah.",
      );
      if (
        shouldApplyReactWebUiGuidance(
          project.platforms ?? [],
          claimed.context.design.platform,
        )
      ) {
        rules.push(
          project.language === "en"
            ? "Web UI Implementation Standard (unless PRD/template specifies a non-React stack like Astro/Flutter): build with React Functional Components + TypeScript, Tailwind CSS exclusively, 'lucide-react' icons, 'framer-motion' for subtle transitions and micro-interactions (respecting prefers-reduced-motion), and clean shadcn/ui-style components faithfully translating the DesignKit layout, visual style, and --vk-* tokens."
            : "Standar Implementasi UI Web (kecuali PRD/template menetapkan stack non-React seperti Astro/Flutter): gunakan React Functional Components + TypeScript, styling eksklusif Tailwind CSS, ikon dari 'lucide-react', animasi halus & micro-interactions dari 'framer-motion' (hormati prefers-reduced-motion), serta komponen bersih bergaya shadcn/ui (border 1px, sudut membulat, kontras tinggi, dukungan dark/light) sambil menerjemahkan tata letak, gaya visual, dan token --vk-* dari DESIGN.md secara setia.",
        );
      }
      if (claimed.context.design.page.html_omitted) {
        rules.push(
          `HTML halaman "${claimed.context.design.page.key}" > 40 KB sehingga tidak disisipkan langsung. Panggil get_task_design dengan page_key="${claimed.context.design.page.key}" untuk membaca HTML lengkapnya.`,
        );
      }
    }
    if (claimed.context.deletedDesignPageWarning) {
      rules.push(
        "Peringatan: halaman desain tertaut pada task ini sudah dihapus di DesignKit, sehingga task dikerjakan tanpa gerbang desain.",
      );
    }
    if (claimed.isFirstTask) {
      rules.unshift(
        project.language === "en"
          ? "If this session has not read the full PRD yet, call get_prd once before starting the first task; for later tasks rely on context.relevant_prd or call get_prd with a section filter."
          : "Jika sesi ini belum membaca PRD lengkap, panggil get_prd sekali sebelum mulai mengoding task pertama; untuk task berikutnya cukup gunakan context.relevant_prd atau get_prd per section.",
      );
      if (claimed.context.templateRepoUrl) {
        rules.unshift(
          project.language === "en"
            ? `Clone the starter repository first because this is the first task with a template: ${claimed.context.templateRepoUrl}`
            : `Karena ini task pertama dan template dipilih, clone starter repository terlebih dahulu dari: ${claimed.context.templateRepoUrl}`,
        );
      }
    }

    return formatMcpSuccess({
      summary: `Task ${claimed.task.key} ("${claimed.task.title}") diklaim untuk dikerjakan.`,
      data: {
        task: {
          key: claimed.task.key,
          title: claimed.task.title,
          description: claimed.task.description,
          feature_key: claimed.task.featureKey,
          sub_feature_key: claimed.task.subFeatureKey,
          phase: claimed.task.phase,
          priority: claimed.task.priority,
          acceptance_criteria: claimed.task.acceptanceCriteria,
          depends_on: claimed.task.dependsOn,
          attempts: claimed.task.attempts,
        },
        context: {
          project_title: project.title,
          platforms: project.platforms ?? [],
          storage_mode: project.storageMode ?? null,
          tech_stack: claimed.context.techStack,
          relevant_prd: {
            requirements: claimed.context.requirements,
            core_features_excerpt: claimed.context.coreFeaturesExcerpt,
            architecture_excerpt: claimed.context.architectureExcerpt,
            database_schema_excerpt: claimed.context.databaseSchemaExcerpt,
          },
          template: claimed.context.templateRepoUrl
            ? { repo_url: claimed.context.templateRepoUrl }
            : {},
          ...(claimed.context.design ? { design: claimed.context.design } : {}),
          rules,
        },
      },
      nextSteps: getImplementationLoopSteps(project.language),
    });
  },
};

