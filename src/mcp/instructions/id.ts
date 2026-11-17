import type { InstructionPack } from "./types";

export const ID_INSTRUCTIONS: InstructionPack = {
  startProjectSteps: (projectId: string) => [
    `Tulis file .vibekit/project.json di root repo berisi {"project_id":"${projectId}"}.`,
    "Buat 5 pertanyaan klarifikasi yang spesifik untuk ide ini, dalam bahasa sederhana untuk pemula, mencakup 5 topik: (a) siapa pengguna utama & cara mereka mengatasi masalah sekarang (type: text); (b) aksi pertama saat membuka aplikasi (single_select, 4-5 opsi); (c) tiga fitur paling wajib ada (multi_select, 4-6 opsi, max_select: 3); (d) keunggulan dibanding cara sekarang (multi_select, 4-6 opsi); (e) alasan pengguna kembali memakai aplikasi (multi_select, 4-6 opsi).",
    "Setiap opsi maksimal 40 karakter, spesifik dan relevan dengan ide (bukan generik).",
    `Panggil save_questions dengan project_id "${projectId}" dan daftar pertanyaan tersebut.`,
  ],
  saveQuestionsNextSteps: (answerUrl: string) => [
    `Beri tahu user: buka tautan ${answerUrl}, jawab pertanyaan, lalu tekan tombol "Bikin Struktur".`,
    'Minta user kembali ke sini dan mengetik "lanjut". JANGAN lanjut sebelum user bilang lanjut.',
    "Setelah user bilang lanjut, panggil get_answers dengan project_id yang sama.",
  ],
  pendingAnswersSteps: (answerUrl: string) => [
    `User belum menekan "Bikin Struktur". Minta user membuka ${answerUrl}, mengisi jawaban (atau klik Lewati), lalu menekan "Bikin Struktur".`,
    "JANGAN membuat jawaban sendiri. Tunggu sampai user mengetik 'lanjut', lalu panggil get_answers lagi.",
  ],
  answeredAnswersSteps: () => [
    "Baca idea dan seluruh jawaban user (untuk jawaban yang dilewati, gunakan asumsi paling masuk akal).",
    "Susun 4-8 fitur utama (masing-masing 2-5 sub-fitur) dengan fase 1-4: Fase 1 = fondasi agar produk bisa dipakai pertama kali; Fase 2 = pelengkap fitur inti; Fase 3 = laporan/keamanan/nilai tambah; Fase 4 = penyesuaian & polesan.",
    "Judul fitur singkat (maks 4 kata), deskripsi satu kalimat, key kebab-case unik. Jangan menambah fitur yang tidak didukung ide atau jawaban user.",
    "Panggil save_structure dengan project_id dan daftar fitur tersebut.",
  ],
  saveStructureNextSteps: (mapUrl?: string) => [
    `Beri tahu user: buka ${mapUrl ?? "halaman Struktur (/map)"} untuk meninjau atau mengedit peta fitur, lalu tekan tombol "Lanjut ke PRD".`,
    'Minta user kembali ke sini dan mengetik "lanjut" setelah menekan tombol tersebut. JANGAN mulai menulis PRD sebelum user menekan "Lanjut ke PRD" dan bilang lanjut.',
  ],
  prdNextSectionSteps: (missing: string[], prdUrl?: string) =>
    missing.length > 0
      ? [
          `Lanjutkan menulis bagian PRD berikutnya: "${missing[0]}" menggunakan save_prd_section. Bagian tersisa: ${missing.join(", ")}.`,
        ]
      : [
          `Seluruh 7 bagian PRD sudah lengkap! Beri tahu user untuk meninjau atau mengedit dokumen PRD di ${prdUrl ?? "halaman PRD (/prd)"}, lalu tekan tombol "Buka Kanban Task".`,
          'Minta user kembali ke sini dan mengetik "lanjut" setelah menekan "Buka Kanban Task". JANGAN memanggil create_tasks sebelum user menekan tombol tersebut dan bilang lanjut.',
        ],
  prdReadyForTasksSteps: () => [
    "User sudah menyetujui PRD! Panggil get_prd dan get_structure.",
    "Pecah menjadi task kecil (~15-60 menit kerja agent per task) dengan key T-001.., acceptance_criteria 1-8 butir, dan depends_on yang valid (task pertama fase 1 wajib setup proyek).",
    "Panggil create_tasks (maks 100 task per panggilan).",
  ],
  createTasksNextSteps: (tasksUrl?: string) => [
    `Daftar task sudah siap di papan Kanban! Beri tahu user untuk memeriksa daftar task di ${tasksUrl ?? "halaman Kanban (/tasks)"}, lalu tekan tombol "Kerjakan Agent".`,
    'Minta user kembali ke sini dan mengetik "lanjut" (atau memerintahkan pengerjaan) setelah menekan tombol "Kerjakan Agent". JANGAN memanggil get_next_task sebelum user menekan "Kerjakan Agent".',
  ],
  implementationLoopSteps: () => [
    "Kerjakan HANYA task yang diberikan. Ikuti context.tech_stack dan context.rules.",
    "Setelah selesai, jalankan pengecekan proyek (build/lint/test jika ada) dan pastikan seluruh acceptance_criteria terpenuhi.",
    "Jika berhasil -> panggil complete_task (summary + files_changed). Jika gagal setelah dicoba wajar -> panggil fail_task dengan alasan jelas.",
    "Setelah complete_task, panggil get_next_task lagi hingga task=null (all_done).",
  ],
  implementationRules: [
    "Jangan mengubah file di luar lingkup task.",
    "Jangan menyimpan rahasia (API key) di kode atau repo.",
    "Commit kecil dengan pesan jelas setelah task selesai.",
    "Jika persyaratan ambigu, pilih opsi paling sederhana dan tulis asumsinya di summary.",
  ],
  doneSteps: () => [
    "Seluruh task sudah selesai! Beri tahu user bahwa project telah selesai dan arahkan untuk meninjau hasilnya di dashboard.",
  ],
};
