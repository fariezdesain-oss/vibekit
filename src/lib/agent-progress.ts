import type { ProjectStage } from "@/core/state-machine";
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

export function derivePrdBannerState(params: {
  doneCount: number;
  totalSections: number;
  tasksCount: number;
  prdApproved?: boolean;
}): AgentProgressBannerState {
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
  tasks: Array<{ status: TaskStatus; retryable: boolean }>;
  executionApproved?: boolean;
}): AgentProgressBannerState {
  const total = params.tasks.length;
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

  const hasRunnableTask = params.tasks.some(
    (t) =>
      t.status === "todo" ||
      t.status === "in_progress" ||
      (t.status === "failed" && t.retryable),
  );

  if (!hasRunnableTask) {
    return {
      status: "blocked",
      title: `${total - doneCount} task terhenti dan membutuhkan bantuan`,
      description:
        "Terdapat task gagal yang tidak dapat dicoba ulang otomatis. Klik kartu task di kolom Gagal untuk melihat alasannya.",
      statusLabel: "Butuh tindakan",
    };
  }

  const hasStartedWork = params.tasks.some(
    (t) => t.status === "in_progress" || t.status === "done",
  );
  if (!params.executionApproved && !hasStartedWork) {
    return {
      status: "completed",
      title: `${total} task siap di papan Kanban!`,
      description:
        'Periksa daftar task di bawah, lalu tekan tombol "Kerjakan Agent" agar agent mulai mengerjakan seluruh task sampai selesai.',
      statusLabel: "Siap ditinjau",
    };
  }

  return {
    status: "loading",
    title: `Agent siap / sedang mengerjakan task (${doneCount}/${total} selesai)...`,
    description:
      'Pengerjaan sudah dikonfirmasi. Kembali ke chat AI agent kamu dan ketik "lanjut" jika sesi menunggu, agent akan mengerjakan sampai seluruh task selesai.',
    statusLabel: "Sinkronisasi otomatis 3 dtk",
  };
}
