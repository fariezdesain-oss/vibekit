import { findUnlinkedDesignPages } from "@/core/design-state";
import type { ProjectStage } from "@/core/state-machine";
import { MAX_RETRYABLE_ATTEMPTS } from "@/core/task-picker";
import type {
  DesignPageStatus,
  DesignProjectStatus,
} from "@/lib/schemas/design";
import type { TaskStatus } from "@/lib/schemas/task";

export type AgentWaitStatus = "loading" | "completed" | "blocked";

export interface AgentProgressBannerState {
  status: AgentWaitStatus;
  title: string;
  description: string;
  statusLabel: string;
}

export function deriveQuestionsBannerState(params: {
  stage: ProjectStage;
  questionCount: number;
  answersSubmitted: boolean;
  structureReady: boolean;
  answersUpdatedAfterSync?: boolean;
}): AgentProgressBannerState {
  if (params.questionCount === 0) {
    return {
      status: "loading",
      title:
        params.stage === "idea"
          ? "Menunggu agent memulai klarifikasi..."
          : "Menunggu agent membuat daftar pertanyaan...",
      description:
        "Tempelkan prompt di bawah ke AI agent kamu agar agent menyusun 5 pertanyaan klarifikasi khusus untuk idemu.",
      statusLabel: "Sinkronisasi otomatis 3 dtk",
    };
  }

  if (params.structureReady && params.answersUpdatedAfterSync) {
    return {
      status: "loading",
      title: "Jawaban diperbarui! Menunggu agent menyinkronkan PRD & Task...",
      description:
        'Salin prompt di bawah ke chat AI agent kamu agar perubahan jawaban ini ikut memperbarui Struktur, PRD, dan daftar Task.',
      statusLabel: "Perlu sinkronisasi",
    };
  }

  if (params.structureReady) {
    return {
      status: "completed",
      title: "Peta fitur selesai disusun oleh agent!",
      description:
        "Agent telah menghasilkan struktur fitur berdasarkan jawabanmu. Buka halaman Peta Fitur untuk melihat dan mengeditnya.",
      statusLabel: "Selesai",
    };
  }

  if (params.answersSubmitted) {
    return {
      status: "loading",
      title: "Menunggu agent menyusun peta fitur...",
      description:
        'Kembali ke chat AI agent kamu dan ketik "lanjut". Jika sesi agent baru, gunakan prompt di bawah.',
      statusLabel: "Sinkronisasi otomatis 3 dtk",
    };
  }

  return {
    status: "completed",
    title: `${params.questionCount} pertanyaan klarifikasi siap dijawab!`,
    description:
      'Agent sudah menghasilkan pertanyaan untuk idemu. Jawab pertanyaan di bawah atau klik Lewati, lalu tekan "Bikin Struktur".',
    statusLabel: "Output diterima",
  };
}

export function deriveMapBannerState(params: {
  featureCount: number;
  prdDoneCount: number;
  totalPrdSections?: number;
  structureApproved?: boolean;
  uncoveredFeatureCount?: number;
  structureUpdatedAfterSync?: boolean;
}): AgentProgressBannerState {
  const totalSections = params.totalPrdSections ?? 7;

  if (params.featureCount === 0) {
    return {
      status: "loading",
      title: "Belum ada peta fitur. Menunggu agent...",
      description:
        "Agent akan menyusun peta fitur melalui tool save_structure setelah kamu menjawab pertanyaan klarifikasi.",
      statusLabel: "Sinkronisasi otomatis 3 dtk",
    };
  }

  const uncoveredCount = params.uncoveredFeatureCount ?? 0;
  if (uncoveredCount > 0 || params.structureUpdatedAfterSync) {
    return {
      status: "loading",
      title:
        uncoveredCount > 0
          ? `${uncoveredCount} fitur tambahan belum memiliki task di Kanban!`
          : "Perubahan struktur tersimpan! Menunggu sinkronisasi agent...",
      description:
        'Salin prompt di bawah ke chat AI agent kamu agar agent membaca fitur terbaru, memperbarui PRD, dan menambahkan task baru tanpa menghapus task yang sudah selesai.',
      statusLabel: "Perlu sinkronisasi",
    };
  }

  if (params.prdDoneCount === 0 && !params.structureApproved) {
    return {
      status: "completed",
      title: "Peta fitur selesai disusun oleh agent!",
      description:
        'Tinjau atau edit fitur di bawah. Jika sudah sesuai, tekan tombol "Lanjut ke PRD" lalu ketik "lanjut" di chat agent.',
      statusLabel: "Siap ditinjau",
    };
  }

  if (params.prdDoneCount === 0) {
    return {
      status: "loading",
      title: "Menunggu agent mulai menulis PRD...",
      description:
        'Struktur sudah disetujui. Kembali ke chat AI agent kamu dan ketik "lanjut" agar agent menulis 7 bagian PRD.',
      statusLabel: "Menunggu PRD",
    };
  }

  if (params.prdDoneCount < totalSections) {
    return {
      status: "completed",
      title: `Peta fitur siap, agent sudah menulis ${params.prdDoneCount}/${totalSections} bagian PRD`,
      description:
        "Kamu tetap dapat mengedit struktur di bawah atau lanjut ke halaman PRD untuk memantau bagian berikutnya.",
      statusLabel: "Output diterima",
    };
  }

  return {
    status: "completed",
    title: `Peta fitur & seluruh ${totalSections} bagian PRD sudah siap!`,
    description:
      "Struktur dan dokumen PRD sudah lengkap. Lanjutkan ke halaman PRD untuk meninjau atau masuk ke tahap task.",
    statusLabel: "Selesai",
  };
}

export interface BannerSyncContext {
  needsSync?: boolean;
  answersUpdated?: boolean;
  structureUpdated?: boolean;
  prdNeedsUpdate?: boolean;
  tasksNeedsUpdate?: boolean;
  uncoveredFeatures?: readonly string[];
}

export function buildProjectSyncPrompt(params: {
  projectId: string;
  uncoveredFeatures?: readonly string[];
  answersUpdated?: boolean;
}): string {
  const uncovered = params.uncoveredFeatures ?? [];
  if (uncovered.length > 0) {
    return `Ada fitur tambahan (${uncovered.join(", ")}) pada project ${params.projectId}. Panggil get_project_status dan get_structure, perbarui PRD yang terdampak, lalu tambahkan task baru dengan create_tasks (mode: append).`;
  }
  if (params.answersUpdated) {
    return `Jawaban pertanyaan project ${params.projectId} diperbarui. Panggil get_project_status, get_answers, dan get_structure lalu perbarui Struktur (bila perlu), PRD, dan Task yang terdampak.`;
  }
  return `Struktur fitur project ${params.projectId} diperbarui. Panggil get_project_status dan get_structure lalu perbarui PRD dan Task yang terdampak.`;
}

export function derivePrdBannerState(params: {
  doneCount: number;
  totalSections: number;
  tasksCount: number;
  prdApproved?: boolean;
  syncState?: BannerSyncContext;
}): AgentProgressBannerState {
  const uncoveredCount = params.syncState?.uncoveredFeatures?.length ?? 0;
  if (
    params.syncState?.prdNeedsUpdate ||
    (params.syncState?.answersUpdated && params.doneCount > 0) ||
    (params.syncState?.structureUpdated && params.doneCount > 0) ||
    (uncoveredCount > 0 && params.doneCount > 0)
  ) {
    return {
      status: "loading",
      title:
        uncoveredCount > 0
          ? `Ada ${uncoveredCount} fitur baru di struktur yang perlu disinkronkan ke PRD & Task`
          : params.syncState?.answersUpdated
            ? "Jawaban pertanyaan diperbarui! Menunggu sinkronisasi agent..."
            : "Struktur fitur diperbarui! Menunggu sinkronisasi agent ke PRD...",
      description:
        "Salin prompt di bawah ke chat AI agent kamu agar agent memperbarui bagian PRD yang terdampak serta daftar task.",
      statusLabel: "Perlu sinkronisasi",
    };
  }

  if (params.doneCount < params.totalSections) {
    return {
      status: "loading",
      title: `Menunggu agent melengkapi PRD (${params.doneCount}/${params.totalSections} bagian)...`,
      description:
        "Agent akan menulis 7 bagian PRD satu per satu lewat tool save_prd_section. Perubahan langsung muncul di halaman ini.",
      statusLabel: "Sinkronisasi otomatis 3 dtk",
    };
  }

  if (params.tasksCount === 0 && !params.prdApproved) {
    return {
      status: "completed",
      title: `Seluruh ${params.totalSections} bagian PRD selesai ditulis!`,
      description:
        'Tinjau atau edit dokumen PRD di bawah. Jika sudah sesuai, tekan "Buka Kanban Task" lalu ketik "lanjut" di chat agent.',
      statusLabel: "Siap ditinjau",
    };
  }

  if (params.tasksCount === 0) {
    return {
      status: "loading",
      title: `${params.doneCount}/${params.totalSections} bagian PRD lengkap! Menunggu agent membuat daftar task...`,
      description:
        'PRD sudah disetujui. Kembali ke chat AI agent kamu dan ketik "lanjut" agar agent memecah PRD menjadi task di Kanban.',
      statusLabel: "Menunggu task",
    };
  }

  return {
    status: "completed",
    title: `PRD lengkap (${params.doneCount}/${params.totalSections}) dan ${params.tasksCount} task sudah siap!`,
    description:
      "Agent sudah menghasilkan seluruh dokumen PRD serta daftar task implementasi. Lanjutkan ke papan Kanban.",
    statusLabel: "Selesai",
  };
}

export function deriveTasksBannerState(params: {
  tasks: Array<{
    status: TaskStatus;
    retryable: boolean;
    key?: string;
    attempts?: number;
    dependsOn?: string[];
    designPageKey?: string | null;
  }>;
  executionApproved?: boolean;
  syncState?: BannerSyncContext;
  designPageStatuses?: Record<string, DesignPageStatus>;
}): AgentProgressBannerState {
  const total = params.tasks.length;
  const uncoveredCount = params.syncState?.uncoveredFeatures?.length ?? 0;

  if (
    total > 0 &&
    (params.syncState?.tasksNeedsUpdate || uncoveredCount > 0)
  ) {
    return {
      status: "loading",
      title:
        uncoveredCount > 0
          ? `${uncoveredCount} fitur baru belum memiliki task di Kanban!`
          : params.syncState?.answersUpdated
            ? "Jawaban pertanyaan diperbarui! Menunggu sinkronisasi task..."
            : "Perubahan struktur/PRD perlu disinkronkan ke daftar task...",
      description:
        'Salin prompt di bawah ke chat AI agent kamu agar agent memperbarui PRD dan menambahkan task baru (mode append) tanpa menghapus progres lama.',
      statusLabel: "Perlu sinkronisasi",
    };
  }

  if (total === 0) {
    return {
      status: "loading",
      title: "Belum ada task. Menunggu agent memecah PRD menjadi task...",
      description:
        "Agent akan memanggil create_tasks setelah seluruh 7 bagian PRD selesai dan disetujui.",
      statusLabel: "Sinkronisasi otomatis 3 dtk",
    };
  }

  const doneCount = params.tasks.filter((t) => t.status === "done").length;
  if (doneCount === total) {
    return {
      status: "completed",
      title: `Semua ${total} task selesai dikerjakan!`,
      description:
        "Seluruh task implementasi pada project ini telah diselesaikan dan berstatus selesai.",
      statusLabel: "Selesai",
    };
  }

  const isPermanentlyFailed = (t: (typeof params.tasks)[number]) =>
    t.status === "failed" &&
    (!t.retryable || (t.attempts ?? 0) >= MAX_RETRYABLE_ATTEMPTS);

  const isStatusClaimableOrRunning = (t: (typeof params.tasks)[number]) =>
    t.status === "todo" ||
    t.status === "in_progress" ||
    (t.status === "failed" &&
      t.retryable &&
      (t.attempts ?? 0) < MAX_RETRYABLE_ATTEMPTS);

  let runnableTasks: typeof params.tasks;
  const statusByKey = new Map<string, TaskStatus>();
  const allHaveKeys =
    params.tasks.length > 0 && params.tasks.every((t) => Boolean(t.key));
  if (allHaveKeys) {
    for (const t of params.tasks) {
      statusByKey.set(t.key!, t.status);
    }
    const permanentlyBlocked = new Set(
      params.tasks.filter(isPermanentlyFailed).map((t) => t.key!),
    );
    let changed = true;
    while (changed) {
      changed = false;
      for (const t of params.tasks) {
        if (permanentlyBlocked.has(t.key!)) continue;
        if (
          (t.dependsOn ?? []).some((depKey) => {
            const depStatus = statusByKey.get(depKey);
            return (
              depStatus !== "done" &&
              (permanentlyBlocked.has(depKey) || !statusByKey.has(depKey))
            );
          })
        ) {
          permanentlyBlocked.add(t.key!);
          changed = true;
        }
      }
    }
    runnableTasks = params.tasks.filter(
      (t) => !permanentlyBlocked.has(t.key!) && isStatusClaimableOrRunning(t),
    );
  } else {
    runnableTasks = params.tasks.filter(isStatusClaimableOrRunning);
  }

  if (runnableTasks.length === 0) {
    return {
      status: "blocked",
      title: `${total - doneCount} task terhenti dan membutuhkan bantuan`,
      description:
        "Terdapat task gagal yang tidak dapat dicoba ulang otomatis. Klik kartu task di kolom Gagal untuk melihat alasannya.",
      statusLabel: "Butuh tindakan",
    };
  }

  if (!params.executionApproved) {
    return {
      status: "completed",
      title: `${total} task siap di papan Kanban!`,
      description:
        'Periksa daftar task di bawah, lalu tekan tombol "Kerjakan Agent" agar agent mulai mengerjakan seluruh task sampai selesai.',
      statusLabel: "Siap ditinjau",
    };
  }

  if (params.designPageStatuses) {
    const hasActiveInProgress = runnableTasks.some(
      (t) => t.status === "in_progress",
    );
    if (!hasActiveInProgress) {
      const isTaskWaitingDesign = (t: (typeof params.tasks)[number]) =>
        Boolean(
          t.designPageKey &&
            params.designPageStatuses?.[t.designPageKey] &&
            params.designPageStatuses[t.designPageKey] !== "approved",
        );
      const depsReady = (t: (typeof params.tasks)[number]) =>
        !allHaveKeys ||
        (t.dependsOn ?? []).every(
          (depKey) => statusByKey.get(depKey) === "done",
        );
      const readyCandidates = runnableTasks.filter(
        (t) => t.status !== "in_progress" && depsReady(t),
      );
      if (
        readyCandidates.length > 0 &&
        readyCandidates.every(isTaskWaitingDesign)
      ) {
        const waitingPages = [
          ...new Set(readyCandidates.map((t) => t.designPageKey!)),
        ];
        return {
          status: "blocked",
          title: `Menunggu persetujuan ${waitingPages.length} halaman di DesignKit`,
          description: `Task UI (${waitingPages.join(", ")}) tertahan hingga halaman desain terkait berstatus Disetujui di DesignKit.`,
          statusLabel: "Menunggu desain",
        };
      }
    }
  }

  return {
    status: "loading",
    title: `Agent siap / sedang mengerjakan task (${doneCount}/${total} selesai)...`,
    description:
      'Pengerjaan sudah dikonfirmasi. Kembali ke chat AI agent kamu dan ketik "lanjut" jika sesi menunggu, agent akan mengerjakan sampai seluruh task selesai.',
    statusLabel: "Sinkronisasi otomatis 3 dtk",
  };
}

export interface KanbanDesignBannerState {
  kind: "stale" | "unlinked" | "in_progress";
  title: string;
  description: string;
  staleCount: number;
  unlinkedPages?: string[];
}

export function buildUnlinkedDesignPagesPrompt(
  projectId: string,
  unlinkedPages: readonly string[],
): string {
  return `Ada halaman DesignKit yang belum tertaut ke task UI (${unlinkedPages.join(", ")}) pada project ${projectId}. Panggil link_tasks_to_design atau create_tasks (mode: append) untuk menautkannya sebelum eksekusi.`;
}

export function deriveKanbanDesignBanner(params: {
  designSummary: {
    status: DesignProjectStatus;
    approvedPages: number;
    totalPages: number;
  } | null;
  designPages?: Array<{ key: string }>;
  tasks: Array<{ designPageKey?: string | null; designStale?: boolean }>;
}): KanbanDesignBannerState | null {
  const staleCount = params.tasks.filter((t) => Boolean(t.designStale)).length;
  if (staleCount > 0) {
    return {
      kind: "stale",
      staleCount,
      title: `${staleCount} task UI ditandai Desain berubah`,
      description:
        "Halaman di DesignKit direvisi setelah task terkait mulai dikerjakan. Tinjau perubahannya di DesignKit atau minta agent memperbarui UI.",
    };
  }

  if (!params.designSummary) {
    return null;
  }

  if (params.designSummary.status !== "done") {
    return {
      kind: "in_progress",
      staleCount: 0,
      title: `DesignKit belum selesai (${params.designSummary.approvedPages}/${params.designSummary.totalPages} halaman disetujui)`,
      description:
        "Task non-UI tetap bisa dikerjakan. Task UI yang tertaut ke halaman DesignKit menunggu halaman disetujui terlebih dahulu.",
    };
  }

  const unlinkedPages =
    params.tasks.length > 0
      ? findUnlinkedDesignPages(
          (params.designPages ?? []).map((p) => p.key),
          params.tasks.map((t) => t.designPageKey),
        )
      : [];
  if (unlinkedPages.length > 0) {
    return {
      kind: "unlinked",
      staleCount: 0,
      unlinkedPages,
      title: `${unlinkedPages.length} halaman DesignKit belum tertaut ke task UI`,
      description: `Halaman (${unlinkedPages.join(", ")}) belum memiliki task dengan design_page_key. Tautkan lewat detail task atau minta agent menambahkan task UI sebelum menekan "Kerjakan Agent".`,
    };
  }

  return null;
}
