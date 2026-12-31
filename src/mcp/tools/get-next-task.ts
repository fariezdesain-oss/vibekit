import { assertAllowedStageForTool, stageAtLeast } from "@/core/state-machine";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { claimNextTaskTx } from "@/db/repositories/tasks-repo";
import {
  buildFoundationDesignRules,
  buildTaskUiImplementationRules,
} from "@/design/task-handoff";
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
      if (claimed.code === "FORBIDDEN_STAGE") {
        return formatMcpError({
          code: "FORBIDDEN_STAGE",
          problem: "Tahap project saat ini belum mengizinkan pengambilan task.",
          fix: "Pastikan PRD dan eksekusi task sudah disetujui user terlebih dahulu.",
        });
      }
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
    const hasOutOfScope = (claimed.task.outOfScope?.length ?? 0) > 0;
    const hasFeatureBoundaries = Boolean(claimed.context.featureBoundaries);
    if (hasOutOfScope || hasFeatureBoundaries) {
      rules.push(
        project.language === "en"
          ? "STRICT BOUNDARIES & NON-GOALS: Do NOT build, add, or modify anything forbidden by task.out_of_scope or context.feature_boundaries.non_goals, and strictly obey context.feature_boundaries.constraints."
          : "PATUHI BATASAN & LARANGAN: dilarang membuat atau menambah hal apa pun yang tercatat di task.out_of_scope dan context.feature_boundaries.non_goals, serta patuhi seluruh context.feature_boundaries.constraints.",
      );
    }
    if (claimed.context.authContract) {
      rules.push(
        project.language === "en"
          ? `MANDATORY AUTH BETTER AUTH: Read ${claimed.context.authContract.guide_resource_uri} and implement authentication with Better Auth (https://better-auth.com/) per context.auth_contract; DO NOT hand-roll password hashing, custom JWTs, or custom session tables.`
          : `AUTENTIKASI WAJIB BETTER AUTH: baca resource ${claimed.context.authContract.guide_resource_uri} lalu terapkan Better Auth (https://better-auth.com/) sesuai context.auth_contract; DILARANG membuat hashing password, JWT, atau tabel sesi manual.`,
      );
    }
    if (claimed.context.design) {
      const d = claimed.context.design;
      rules.push(
        ...buildTaskUiImplementationRules({
          language: project.language,
          platforms: project.platforms ?? [],
          designPlatform: d.platform,
          isCustomStyle: d.is_custom_style,
          styleName: d.ui_style_name,
          effectLevel: d.effect_level,
          motionPackages: d.motion_stack.packages,
          pageKey: d.page.key,
          htmlOmitted: d.page.html_omitted,
          sandboxCodeOmitted: d.page.sandbox_code_omitted,
          surfaceMode: d.page.surface_mode,
          referenceCount: d.reference_count,
          kitCssResourceUri: d.kit_css_resource_uri,
          sandboxDependencies: d.sandbox_dependencies,
        }),
      );
    } else if (claimed.context.designFoundation) {
      const df = claimed.context.designFoundation;
      rules.push(
        ...buildFoundationDesignRules({
          language: project.language,
          platforms: project.platforms ?? [],
          designPlatform: df.platform,
          isCustomStyle: df.is_custom_style,
          styleName: df.ui_style_name,
          motionPackages: df.motion_stack.packages,
          hasSharedCss: Boolean(df.shared_css),
          hasPatternCss: Boolean(df.pattern_css),
          kitCssResourceUri: df.kit_css_resource_uri,
          referenceCount: df.reference_count,
          sandboxDependencies: df.sandbox_dependencies,
        }),
      );
    }

    if (claimed.context.deletedDesignPageWarning) {
      rules.push(
        "Peringatan: halaman desain tertaut pada task ini sudah dihapus di DesignKit, sehingga task dikerjakan tanpa gerbang desain.",
      );
    }
    const projectAttachmentMetas = claimed.context.projectAttachments ?? [];
    if (projectAttachmentMetas.length > 0) {
      rules.push(
        project.language === "en"
          ? "Idea attachments exist on this project (listed in context.project_attachments); call get_project_attachments if you need their raw extracted specs, data, or images."
          : "Project ini memiliki lampiran Ide (lihat daftar di context.project_attachments); panggil get_project_attachments jika memerlukan spesifikasi, data mentah, atau gambar aslinya.",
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

    const baseSteps = getImplementationLoopSteps(project.language);
    const hasDesignHandoff = Boolean(
      claimed.context.design || claimed.context.designFoundation,
    );
    const handoffPlatform =
      claimed.context.design?.platform ??
      claimed.context.designFoundation?.platform;
    const isMobileOnlyDesign =
      handoffPlatform === "mobile" ||
      ((project.platforms?.length ?? 0) > 0 &&
        !project.platforms!.includes("web") &&
        project.platforms!.includes("mobile"));
    const nextSteps = hasDesignHandoff
      ? [
          isMobileOnlyDesign
            ? project.language === "en"
              ? "Before calling complete_task, verify --vk-* theme translation in React Native / Expo components, smooth native Reanimated/Animated transitions with reduced-motion guard, real empty/loading/error states, accessibility labels, and zero em dashes or fake filler data against DESIGN.md."
              : "Sebelum memanggil complete_task, verifikasi penerjemahan token --vk-* ke tema React Native / Expo, transisi native yang halus dengan guard reduced-motion, state empty/loading/error nyata, label aksesibilitas, serta bebas em dash dan data filler terhadap DESIGN.md."
            : project.language === "en"
              ? "Before calling complete_task, read vibekit://designkit/craft-guides/motion and verify --vk-* tokens, MotionProvider + SplitWordsHeading (GSAP ScrollTrigger word reveal) + RevealCard (motion/react whileInView + whileHover) + RevealSection, prefers-reduced-motion guard, real empty/loading/error states, visible :focus-visible rings, and zero em dashes or fake filler data against DESIGN.md."
              : "Sebelum memanggil complete_task, baca vibekit://designkit/craft-guides/motion lalu verifikasi kecocokan token --vk-*, pemasangan MotionProvider + SplitWordsHeading (GSAP ScrollTrigger per kata) + RevealCard (motion/react whileInView + whileHover) + RevealSection, guard prefers-reduced-motion, state empty/loading/error nyata, fokus :focus-visible, serta bebas em dash dan data filler terhadap DESIGN.md.",
          ...baseSteps,
        ]
      : baseSteps;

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
          out_of_scope: claimed.task.outOfScope ?? [],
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
          ...(claimed.context.featureBoundaries
            ? { feature_boundaries: claimed.context.featureBoundaries }
            : {}),
          ...(claimed.context.authContract
            ? { auth_contract: claimed.context.authContract }
            : {}),
          ...(claimed.context.design ? { design: claimed.context.design } : {}),
          ...(claimed.context.designFoundation
            ? { design_foundation: claimed.context.designFoundation }
            : {}),
          ...(projectAttachmentMetas.length > 0
            ? {
                project_attachments: projectAttachmentMetas.map((a) => ({
                  id: a.id,
                  filename: a.filename,
                  kind: a.kind,
                  mime_type: a.mimeType,
                  size_bytes: a.sizeBytes,
                })),
              }
            : {}),
          rules,
        },
      },
      nextSteps,
    });
  },
};
