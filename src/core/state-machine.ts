import type { TaskStatus } from "@/lib/schemas/task";

export const PROJECT_STAGES = [
  "idea",
  "questions",
  "structure",
  "prd",
  "tasks",
  "implementation",
  "done",
] as const;

export type ProjectStage = (typeof PROJECT_STAGES)[number];

export type StageCheckResult =
  | { allowed: true }
  | {
      allowed: false;
      code: "FORBIDDEN_STAGE";
      problem: string;
      fix: string;
    };

export interface StageCheckContext {
  answersSubmitted?: boolean;
  structureApproved?: boolean;
  prdApproved?: boolean;
  executionApproved?: boolean;
}

const ALWAYS_ALLOWED_TOOLS = new Set(["get_project_status", "list_tasks"]);

const STAGE_INDEX = new Map<ProjectStage, number>(
  PROJECT_STAGES.map((stage, idx) => [stage, idx]),
);

export function stageAtLeast(
  current: ProjectStage,
  required: ProjectStage,
): boolean {
  return (STAGE_INDEX.get(current) ?? 0) >= (STAGE_INDEX.get(required) ?? 0);
}

export function assertAllowedStageForTool(
  stage: ProjectStage,
  toolName: string,
  ctx: StageCheckContext = {},
): StageCheckResult {
  if (ALWAYS_ALLOWED_TOOLS.has(toolName)) {
    return { allowed: true };
  }

  switch (toolName) {
    case "save_questions": {
      if (stage === "idea" || stage === "questions") {
        return { allowed: true };
      }
      return {
        allowed: false,
        code: "FORBIDDEN_STAGE",
        problem: `Project sudah berada di tahap "${stage}" sehingga pertanyaan klarifikasi tidak bisa dibuat ulang lewat MCP.`,
        fix: "Panggil get_project_status untuk melanjutkan tahap aktif saat ini.",
      };
    }

    case "get_answers": {
      if (stageAtLeast(stage, "questions")) {
        return { allowed: true };
      }
      return {
        allowed: false,
        code: "FORBIDDEN_STAGE",
        problem: `Project masih di tahap "${stage}" dan belum memiliki pertanyaan.`,
        fix: "Buat pertanyaan klarifikasi lalu panggil save_questions terlebih dahulu.",
      };
    }

    case "save_structure": {
      if (stage === "questions" && !ctx.answersSubmitted) {
        return {
          allowed: false,
          code: "FORBIDDEN_STAGE",
          problem:
            'Project masih di tahap "questions" dan user belum menekan tombol "Bikin Struktur" di web.',
          fix: 'Minta user membuka halaman pertanyaan di web, menjawab, dan menekan tombol "Bikin Struktur", lalu memanggil get_answers.',
        };
      }
      if (
        (stage === "questions" && ctx.answersSubmitted) ||
        stage === "structure" ||
        stage === "prd"
      ) {
        return { allowed: true };
      }
      return {
        allowed: false,
        code: "FORBIDDEN_STAGE",
        problem: `Struktur fitur tidak dapat ditimpa pada tahap "${stage}".`,
        fix: "Panggil get_project_status atau minta user mengedit struktur lewat dashboard web.",
      };
    }

    case "get_structure": {
      if (stageAtLeast(stage, "structure")) {
        return { allowed: true };
      }
      return {
        allowed: false,
        code: "FORBIDDEN_STAGE",
        problem: `Project masih di tahap "${stage}" dan belum memiliki struktur fitur.`,
        fix: "Selesaikan tahap pertanyaan dan panggil save_structure terlebih dahulu.",
      };
    }

    case "save_prd_section": {
      if (stage === "structure" && !ctx.structureApproved) {
        return {
          allowed: false,
          code: "FORBIDDEN_STAGE",
          problem:
            'Project masih di tahap "structure" dan user belum menekan tombol "Lanjut ke PRD" setelah meninjau peta fitur.',
          fix: 'Minta user memeriksa peta fitur di halaman Struktur (/map) lalu menekan tombol "Lanjut ke PRD" dan membalas "lanjut".',
        };
      }
      if (
        (stage === "structure" && ctx.structureApproved) ||
        stage === "prd" ||
        stage === "tasks" ||
        stage === "implementation" ||
        stage === "done"
      ) {
        return { allowed: true };
      }
      return {
        allowed: false,
        code: "FORBIDDEN_STAGE",
        problem: `PRD belum bisa ditulis pada tahap "${stage}".`,
        fix: "Pastikan struktur fitur sudah tersimpan lewat save_structure terlebih dahulu.",
      };
    }

    case "get_prd": {
      if (stageAtLeast(stage, "prd")) {
        return { allowed: true };
      }
      return {
        allowed: false,
        code: "FORBIDDEN_STAGE",
        problem: `Project masih di tahap "${stage}" dan belum memasuki penyusunan PRD.`,
        fix: "Simpan struktur fitur dan tunggu user menekan tombol Lanjut ke PRD terlebih dahulu.",
      };
    }

    case "create_tasks": {
      if (stage === "prd" && !ctx.prdApproved) {
        return {
          allowed: false,
          code: "FORBIDDEN_STAGE",
          problem:
            'User belum menekan tombol "Buka Kanban Task" setelah meninjau dokumen PRD.',
          fix: 'Minta user memeriksa dokumen PRD di halaman PRD (/prd) lalu menekan tombol "Buka Kanban Task" dan membalas "lanjut".',
        };
      }
      if (
        (stage === "prd" && Boolean(ctx.prdApproved)) ||
        stage === "tasks" ||
        stage === "implementation" ||
        stage === "done"
      ) {
        return { allowed: true };
      }
      return {
        allowed: false,
        code: "FORBIDDEN_STAGE",
        problem: `Task tidak dapat dibuat pada tahap "${stage}".`,
        fix: "Selesaikan penyimpanan struktur dan PRD terlebih dahulu sebelum memanggil create_tasks.",
      };
    }

    case "get_next_task": {
      if (stage === "tasks" && !ctx.executionApproved) {
        return {
          allowed: false,
          code: "FORBIDDEN_STAGE",
          problem:
            'Daftar task sudah dibuat pada tahap "tasks", namun user belum menekan tombol "Kerjakan Agent" di papan Kanban.',
          fix: 'Minta user membuka papan Kanban (/tasks), memeriksa daftar task, lalu menekan tombol "Kerjakan Agent" dan membalas "lanjut".',
        };
      }
      if (
        (stage === "tasks" && Boolean(ctx.executionApproved)) ||
        stage === "implementation" ||
        stage === "done"
      ) {
        return { allowed: true };
      }
      return {
        allowed: false,
        code: "FORBIDDEN_STAGE",
        problem: `Belum ada daftar task karena project masih di tahap "${stage}".`,
        fix: "Panggil create_tasks terlebih dahulu setelah PRD selesai.",
      };
    }

    case "complete_task":
    case "fail_task": {
      if (stage === "tasks" && !ctx.executionApproved) {
        return {
          allowed: false,
          code: "FORBIDDEN_STAGE",
          problem:
            'Pengerjaan task belum dikonfirmasi karena user belum menekan tombol "Kerjakan Agent" di papan Kanban.',
          fix: 'Minta user membuka papan Kanban (/tasks), memeriksa daftar task, lalu menekan tombol "Kerjakan Agent" dan membalas "lanjut".',
        };
      }
      if (
        (stage === "tasks" && Boolean(ctx.executionApproved)) ||
        stage === "implementation" ||
        stage === "done"
      ) {
        return { allowed: true };
      }
      return {
        allowed: false,
        code: "FORBIDDEN_STAGE",
        problem: `Status task tidak dapat diubah pada tahap "${stage}".`,
        fix: "Panggil get_next_task terlebih dahulu untuk mengambil task yang aktif.",
      };
    }

    default:
      return {
        allowed: false,
        code: "FORBIDDEN_STAGE",
        problem: `Tool "${toolName}" tidak dikenali dalam state machine VibeKit.`,
        fix: "Gunakan daftar tool VibeKit resmi dan periksa get_project_status.",
      };
  }
}

export function deriveProjectTitle(
  explicitTitle: string | undefined,
  idea: string,
): string {
  const trimmedTitle = explicitTitle?.trim();
  if (trimmedTitle && trimmedTitle.length > 0) {
    return trimmedTitle.slice(0, 120);
  }
  const normalizedIdea = idea.replace(/\s+/g, " ").trim();
  return normalizedIdea.slice(0, 60).trim();
}

export function deriveStageAfterTaskChange(
  currentStage: ProjectStage,
  statuses: readonly TaskStatus[],
  options?: { executionApproved?: boolean },
): ProjectStage {
  if (statuses.length === 0) {
    return currentStage === "done" || currentStage === "implementation"
      ? "tasks"
      : currentStage;
  }
  if (statuses.every((s) => s === "done")) {
    return stageAtLeast(currentStage, "tasks") ? "done" : currentStage;
  }
  if (currentStage === "done") {
    return options?.executionApproved === false ? "tasks" : "implementation";
  }
  return currentStage;
}

