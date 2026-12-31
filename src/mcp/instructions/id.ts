import { stageAtLeast } from "@/core/state-machine";
import type { InstructionPack } from "./types";

export const ID_INSTRUCTIONS: InstructionPack = {
  startProjectSteps: (
    projectId: string,
    options?: { hasAttachments?: boolean; authEnforced?: boolean },
  ) => [
    `Tulis file .vibekit/project.json di root repo berisi {"project_id":"${projectId}"}.`,
    ...(options?.hasAttachments
      ? [
          "User melampirkan file referensi Ide (lihat idea_attachments dan blok gambar di respons ini). Baca seluruh dokumen & gambar tersebut terlebih dahulu sebelum menyusun pertanyaan, dan jangan tanyakan ulang detail yang sudah tertulis jelas di lampiran.",
        ]
      : []),
    ...(options?.authEnforced
      ? [
          "Terdeteksi kebutuhan register/login: kebijakan default autentikasi memakai Better Auth (https://better-auth.com/). Pastikan pertanyaan klarifikasi ikut mengonfirmasi metode masuk (Email+Password, OAuth Google/GitHub, verifikasi email, atau pembagian role) tanpa menebak.",
        ]
      : []),
    "Buat 6-8 pertanyaan klarifikasi dalam bahasa sederhana, mencakup: (a) siapa pengguna/perannya & kebiasaan saat ini (type: text); (b) aksi & tampilan pertama saat membuka aplikasi (single_select, 4-5 opsi); (c) fitur-fitur utama yang diinginkan (multi_select, fleksibel sesuai kebutuhan ide user hingga maksimal 30 opsi, misal 8-20+ fitur relevan tanpa memaksakan kuota atau menambah opsi generik yang tidak perlu, JANGAN gunakan max_select agar user bebas memilih sebanyak mungkin); (d) alur kerja utama & batasan aturan bisnis seperti batas peran/kuota/format pembayaran (type: text); (e) hal apa saja yang TIDAK ingin ada atau sengaja dikecualikan / Non-Goals agar tidak berlebihan (type: text); (f) output, laporan, atau integrasi eksternal yang dibutuhkan seperti cetak/ekspor/notifikasi/offline (multi_select, opsi relevan hingga maksimal 30 opsi, tanpa max_select); (g) keunggulan, catatan gaya tampilan, atau batasan khusus lainnya (type: text).",
    "Setiap opsi pada single_select dan multi_select WAJIB berbentuk objek { label, description }: label singkat (maks 40 karakter) yang spesifik sesuai ide, dan description (10-280 karakter) yang menjelaskan maksud atau alur kerja singkat opsi tersebut (tampil sebagai tooltip di UI agar user memahami kegunaannya). Tetap set allow_other=true agar user bebas menambahkan idenya sendiri.",
    `Panggil save_questions dengan project_id "${projectId}" dan daftar pertanyaan tersebut. Jika user sudah menyebutkan platform, jenis database (local/non_local), atau starter template di teks idea maupun lampiran namun field tersebut masih kosong, Anda dapat sekalian mengisinya lewat parameter opsional platforms, storage_mode, dan template_slug pada save_questions.`,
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
  fetchAnswersStep: (projectId: string) =>
    `Panggil get_answers dengan project_id "${projectId}".`,
  answeredAnswersSteps: (options?: {
    hasAttachments?: boolean;
    authEnforced?: boolean;
  }) => [
    options?.hasAttachments
      ? "Baca idea, seluruh lampiran Ide (idea_attachments & blok gambar pada get_answers), dan seluruh jawaban user (untuk jawaban yang dilewati, gunakan fakta dari lampiran atau asumsi paling masuk akal)."
      : "Baca idea dan seluruh jawaban user (untuk jawaban yang dilewati, gunakan asumsi paling masuk akal).",
    "Susun 4-8 fitur utama (dapat hingga 24 fitur, masing-masing 1-12 sub-fitur) dengan fase 1-6 (umumnya 1-4; fase 5-6 untuk ekspansi proyek besar): Fase 1 = fondasi agar produk bisa dipakai pertama kali; Fase 2 = pelengkap fitur inti; Fase 3 = laporan/keamanan/nilai tambah; Fase 4 = penyesuaian & polesan; Fase 5-6 = ekspansi & skala lanjut.",
    "Judul fitur singkat (maks 4 kata), deskripsi satu kalimat, key kebab-case unik. Untuk setiap fitur (WAJIB untuk seluruh fitur Fase 1), isi minimal 1 butir constraints (batasan aturan bisnis/teknis) dan minimal 1 butir non_goals (hal yang DILARANG dibuat di fitur ini). Jangan menambah fitur yang tidak didukung ide, lampiran, atau jawaban user.",
    ...(options?.authEnforced
      ? [
          "Karena fitur autentikasi aktif (Better Auth), cantumkan penggunaan Better Auth pada constraints fitur auth serta larangan membuat hashing password/JWT/tabel sesi manual pada non_goals.",
        ]
      : []),
    "Panggil save_structure dengan project_id dan daftar fitur tersebut.",
  ],
  saveStructureNextSteps: (mapUrl?: string, options?: { structureApproved?: boolean }) =>
    options?.structureApproved
      ? [
          `Struktur tersimpan dan gerbang struktur sudah disetujui! Lanjutkan memeriksa PRD (get_prd) atau menyimpan bagian PRD (save_prd_section).`,
        ]
      : [
          `Beri tahu user: buka ${mapUrl ?? "halaman Struktur (/map)"} untuk meninjau atau mengedit peta fitur, lalu tekan tombol "Lanjut ke PRD".`,
          'Minta user kembali ke sini dan mengetik "lanjut" setelah menekan tombol tersebut. JANGAN mulai menulis PRD sebelum user menekan "Lanjut ke PRD" dan bilang lanjut.',
        ],
  prdNextSectionSteps: (
    missing: string[],
    prdUrl?: string,
    designUrl?: string,
    options?: {
      prdApproved?: boolean;
      hasAttachments?: boolean;
      authEnforced?: boolean;
    },
  ) =>
    missing.length > 0
      ? [
          `Lanjutkan menulis bagian PRD berikutnya: "${missing[0]}" menggunakan save_prd_section. Bagian tersisa: ${missing.join(", ")}. Pastikan bagian "requirements" dan "core_features" memiliki sub-bagian eksplisit "## Batasan" (Constraints) dan "## Non-Goals" (yang tidak boleh dilakukan).`,
          ...(options?.authEnforced
            ? [
                'Kebijakan Auto-Better-Auth aktif: pastikan bagian "tech_stack", "architecture", dan "database_schema" mencantumkan Better Auth (vibekit://guides/better-auth) beserta tabel inti user, session, account, verification.',
              ]
            : []),
          ...(options?.hasAttachments
            ? [
                "Project ini memiliki file lampiran Ide — panggil get_project_attachments bila perlu membaca detail teks dokumen atau gambar referensi asli saat menulis PRD.",
              ]
            : []),
        ]
      : options?.prdApproved
        ? [
            "Seluruh 7 bagian PRD sudah lengkap dan gerbang PRD sudah disetujui! Panggil get_project_status atau lanjutkan ke tahap aktif project.",
          ]
        : [
            `Seluruh 7 bagian PRD sudah lengkap! Beri tahu user untuk meninjau atau mengedit dokumen PRD di ${prdUrl ?? "halaman PRD (/prd)"}.`,
            `Tanyakan apakah user ingin merancang tampilan di DesignKit dulu (disarankan untuk project ber-UI via ${designUrl ?? "DesignKit (/designkit)"}) atau langsung menekan tombol "Buka Kanban Task".`,
            'Minta user kembali ke sini dan mengetik "lanjut" setelah menekan "Buka Kanban Task" (atau selesai di DesignKit). JANGAN memanggil create_tasks sebelum user memilih dan menekan tombol tersebut.',
          ],
  prdReadyForTasksSteps: (
    hasDesign?: boolean,
    options?: { hasAttachments?: boolean; authEnforced?: boolean },
  ) => {
    const authTaskRule = options?.authEnforced
      ? [
          'WAJIB sertakan task setup Better Auth di Fase 1 (membaca vibekit://guides/better-auth, memasang package better-auth, BETTER_AUTH_SECRET/BETTER_AUTH_URL, skema tabel user/session/account/verification, handler /api/auth/[...all], serta halaman login & register), lengkap dengan out_of_scope melarang auth/JWT manual.',
        ]
      : [];
    return hasDesign
      ? [
          `User sudah menyetujui PRD dan desain DesignKit sudah tersedia! Panggil get_prd, get_structure, dan get_task_design (opsional include=["design_md","tokens","motion","references"] jika ada lampiran teks)${options?.hasAttachments ? ", serta get_project_attachments bila ada spesifikasi/contoh data dari lampiran Ide" : ""} terlebih dahulu untuk membaca DESIGN.md, token --vk-*, typography, shared_css, pattern_css, motion_stack, serta pages[].sections dan pages[].states.`,
          'Pastikan bagian "architecture" PRD memuat kontrak API. Sertakan task setup/tema Fase 1 (boleh memakai feature_key "_foundation" tanpa sub_feature_key) untuk memasang motion_stack.packages (gsap + motion + lenis untuk 6 gaya resmi dan Mode Bebas + lucide-react untuk Mode Bebas), membaca blueprint vibekit://designkit/craft-guides/motion, membangun 4 primitif React StrictMode-safe (MotionProvider, SplitWordsHeading, RevealCard, RevealSection) di src/components/motion/, memasang CSS global (--vk-*, shared_css, motion_css, pattern_css), memuat Google Fonts typography, serta menyiapkan shared layout/navigation shell lintas halaman; lalu pecah fitur berurutan (UI dengan data contoh + design_page_key -> API -> Integrasi UI ke API), key T-001..',
          ...authTaskRule,
          "Setiap task UI web wajib memiliki acceptance_criteria (1-8 butir) yang memverifikasi seluruh sections, states (empty/loading/error), modal CRUD aksesibel (focus trap + Esc), pemakaian SplitWordsHeading untuk heading per kata + RevealCard (whileInView + whileHover) untuk semua kartu/komponen, serta prefers-reduced-motion sesuai motion_stack.",
          "Aturan depends_on dan lingkup: UI bergantung pada task tema/fondasi; API bergantung pada skema DB; Integrasi bergantung pada UI dan API fitur yang sama. Task non-UI tidak memakai design_page_key. Untuk Mobile (Expo), ikuti token, struktur, dan transisi native, bukan HTML mentah.",
          "Setiap task implementasi wajib menyertakan out_of_scope (hal yang dilarang ditambah/diubah di luar fitur) serta mematuhi constraints dan non_goals fitur induk.",
          "Panggil create_tasks (maks 100 task per panggilan).",
        ]
      : [
          `User sudah menyetujui PRD! Panggil get_prd dan get_structure${options?.hasAttachments ? " (serta get_project_attachments untuk meninjau file lampiran Ide bila dibutuhkan)" : ""}.`,
          ...authTaskRule,
          "Pecah menjadi task kecil (~15-60 menit kerja agent per task) dengan pola potongan per fitur (UI dengan data contoh -> API -> Integrasi UI ke API), key T-001.., acceptance_criteria 1-8 butir, dan depends_on yang valid (UI bergantung tema, API bergantung skema DB, Integrasi bergantung UI+API; task pertama fase 1 wajib setup proyek dan boleh memakai feature_key '_foundation' tanpa sub_feature_key; task non-UI tanpa design_page_key; Mobile Expo mengikuti struktur/token).",
          "Setiap task implementasi wajib menyertakan out_of_scope (hal yang dilarang ditambah/diubah di luar fitur) serta mematuhi constraints dan non_goals fitur induk.",
          "Panggil create_tasks (maks 100 task per panggilan).",
        ];
  },
  prdCompleteWithDoneDesignSteps: (prdUrl, designUrl) => [
    `PRD 7 bagian dan desain di DesignKit (${designUrl}) sudah siap! Beri tahu user untuk meninjau PRD di ${prdUrl}, lalu tekan tombol "Buka Kanban Task".`,
    'Minta user kembali ke sini dan mengetik "lanjut" setelah menekan tombol "Buka Kanban Task". JANGAN memanggil create_tasks sebelum user menyetujui PRD.',
  ],
  designInProgressBeforeTasksSteps: (design, designUrl) => [
    `Desain DesignKit masih berlangsung (status: ${design.status}, ${design.approved_pages}/${design.total_pages} halaman disetujui). Disarankan menyelesaikan desain di ${designUrl} memakai MCP \`designkit\` sebelum memanggil create_tasks, atau konfirmasi jika user ingin langsung membuat task.`,
  ],
  designChangedSteps: (changedCount, projectId, designUrl) => [
    `Peringatan: ada ${changedCount} task dengan penanda "Desain berubah" karena halaman di DesignKit (${designUrl}) direvisi setelah task dikerjakan. Panggil list_tasks dan get_task_design untuk project_id "${projectId}", lalu beri tahu user dan tawarkan membuat task pembaruan UI (create_tasks mode: append) atau minta user mengabaikan di dashboard.`,
  ],
  tasksWaitingDesignSteps: (waitingCount, designUrl) => [
    `Catatan: ada ${waitingCount} task UI yang menunggu persetujuan halaman desain di DesignKit (${designUrl}).`,
  ],
  unlinkedDesignPagesSteps: (pageKeys, projectId) => [
    `Catatan: ada halaman DesignKit yang belum tertaut ke task UI (${pageKeys.join(", ")}). Panggil link_tasks_to_design untuk project_id "${projectId}" atau tambahkan task UI yang kurang lewat create_tasks (mode: append).`,
  ],
  createTasksNextSteps: (tasksUrl?: string, options?: { executionApproved?: boolean }) =>
    options?.executionApproved
      ? [
          `Daftar task tersimpan di papan Kanban (${tasksUrl ?? "halaman Kanban (/tasks)"}). Eksekusi sudah disetujui — panggil get_next_task untuk melanjutkan pengerjaan.`,
        ]
      : [
          `Daftar task sudah siap di papan Kanban! Beri tahu user untuk memeriksa daftar task di ${tasksUrl ?? "halaman Kanban (/tasks)"}, lalu tekan tombol "Kerjakan Agent".`,
          'Minta user kembali ke sini dan mengetik "lanjut" (atau memerintahkan pengerjaan) setelah menekan tombol "Kerjakan Agent". JANGAN memanggil get_next_task sebelum user menekan "Kerjakan Agent".',
        ],
  syncNextSteps: ({ projectId, stage, syncState, hasStartedTasks, hasTasks }) => {
    const steps: string[] = [];
    const readTools: string[] = [];
    if (syncState.answersUpdated) readTools.push("get_answers");
    readTools.push("get_structure");
    const tasksExist =
      Boolean(hasTasks) ||
      hasStartedTasks ||
      syncState.tasksNeedsUpdate ||
      stageAtLeast(stage, "tasks");
    if (tasksExist) {
      readTools.push("list_tasks");
    }

    steps.push(
      `Terdeteksi pembaruan dari pengguna (${syncState.answersUpdated ? "jawaban klarifikasi" : "struktur fitur"}). Panggil ${readTools.join(", ")} untuk project_id "${projectId}" guna melihat perubahan terbaru.`,
    );

    if (stage === "structure" && syncState.answersUpdated && !syncState.tasksNeedsUpdate && !tasksExist) {
      steps.push(
        "Jika struktur perlu disesuaikan dengan jawaban terbaru dan belum ada task, perbarui peta fitur lewat save_structure lalu minta user meninjau di /map.",
      );
      return steps;
    }

    if (syncState.answersUpdated || syncState.structureNeedsUpdate) {
      if (tasksExist) {
        steps.push(
          "Karena project sudah memiliki task, Struktur tidak dapat ditimpa lewat save_structure. Jika jawaban terbaru menambah/mengubah fitur utama, minta user mengedit Struktur lewat dashboard (/map) sambil mempertahankan key fitur lama yang sudah memiliki task.",
        );
      } else {
        steps.push(
          "Jika jawaban terbaru menambah atau mengubah fitur maupun alur utama, perbarui peta Struktur terlebih dahulu via save_structure.",
        );
      }
    }

    if (syncState.prdNeedsUpdate || syncState.answersUpdated || syncState.structureUpdated) {
      steps.push(
        "Perbarui bagian PRD yang terdampak (misalnya requirements, core_features, user_flow, atau database_schema) menggunakan save_prd_section.",
      );
    }

    if (syncState.tasksNeedsUpdate || syncState.uncoveredFeatures.length > 0) {
      const uncoveredNote =
        syncState.uncoveredFeatures.length > 0
          ? ` Fitur yang belum memiliki task: ${syncState.uncoveredFeatures.join(", ")}.`
          : "";
      const modeGuidance = hasStartedTasks
        ? 'Sudah ada task yang dikerjakan/selesai: WAJIB gunakan create_tasks dengan mode "append" dan nomor key T-xxx lanjutan agar progres lama tidak hilang.'
        : 'Belum ada task yang dikerjakan: gunakan create_tasks (mode "append" untuk menambah task fitur baru, atau "replace" bila merombak daftar task awal).';
      steps.push(`${modeGuidance}${uncoveredNote}`);
    }

    steps.push(
      "Selesaikan seluruh pembaruan Struktur (bila perlu), PRD, dan Task di atas terlebih dahulu, lalu panggil get_project_status untuk melanjutkan tahap aktif.",
    );
    return steps;
  },
  startImplementationSteps: (projectId: string) => [
    `Jika sesi chat ini belum membaca PRD lengkap, panggil get_prd sekali di awal untuk project_id "${projectId}" guna memahami arsitektur, skema database, dan user flow; pada task selanjutnya cukup gunakan context.relevant_prd (atau get_prd dengan filter section bila perlu detail penuh).`,
    `Panggil get_next_task dengan project_id "${projectId}" dan lanjutkan implementasi hingga seluruh task selesai.`,
  ],
  waitingDesignSteps: (waitingPages, designUrl) => [
    `Beri tahu user: setujui halaman desain ini (${waitingPages.join(", ")}) di DesignKit (${designUrl}) agar task UI bisa dikerjakan. Sementara itu tidak ada task lain yang bisa dikerjakan.`,
  ],
  implementationLoopSteps: () => [
    "Kerjakan HANYA task yang diberikan. Ikuti context.tech_stack, context.relevant_prd, dan context.rules (panggil get_prd per section bila perlu detail penuh).",
    "Setelah selesai, jalankan pengecekan proyek (build/lint/test jika ada) dan pastikan seluruh acceptance_criteria terpenuhi.",
    "Jika berhasil -> panggil complete_task (summary + files_changed). Jika gagal setelah dicoba wajar -> panggil fail_task dengan alasan jelas.",
    "Setelah complete_task, panggil get_next_task lagi hingga task=null (all_done).",
  ],
  implementationRules: [
    "Jangan mengubah file di luar lingkup task.",
    "Jangan menyimpan rahasia (API key) di kode atau repo.",
    "Commit kecil dengan pesan jelas setelah task selesai.",
    "Hanya pilih asumsi paling sederhana untuk detail teknis kecil (mis. penamaan variabel internal). Jika persyaratan ambigu pada logika bisnis, skema data, hak akses, atau berpotensi melanggar task.out_of_scope / context.feature_boundaries, DILARANG menebak — hentikan lewat fail_task(retryable=false) dengan pertanyaan jelas untuk user.",
  ],
  noNextTaskSteps: (reason) => {
    switch (reason) {
      case "all_done":
        return [
          "Semua task telah selesai! Beri tahu user bahwa project sudah rampung.",
        ];
      case "no_tasks":
        return [
          "Belum ada task pada project ini. Panggil create_tasks terlebih dahulu untuk membuat daftar task.",
        ];
      case "waiting_in_progress":
        return [
          "Masih ada task yang sedang dikerjakan agent lain. Tunggu hingga selesai atau cek dengan list_tasks.",
        ];
      case "blocked":
        return [
          "Task yang tersisa terblokir oleh dependensi yang gagal (retryable=false atau batas percobaan tercapai). Jelaskan kendalanya kepada user untuk mendapat keputusan.",
        ];
    }
  },
  completeTaskNextSteps: (allDone) =>
    allDone
      ? [
          "Seluruh task sudah berstatus done! Laporkan ringkasan hasil akhir ke pengguna.",
        ]
      : [
          "Panggil get_next_task untuk mengambil task berikutnya.",
          ...ID_INSTRUCTIONS.implementationLoopSteps(),
        ],
  failTaskNextSteps: (retryable) =>
    retryable
      ? ["Panggil get_next_task untuk melanjutkan ke task lain."]
      : [
          "Task memerlukan bantuan user (retryable=false). Jelaskan masalahnya ke user, lalu panggil get_next_task jika ada task lain yang independen.",
        ],
  doneSteps: () => [
    "Seluruh task sudah selesai! Beri tahu user bahwa project telah selesai dan arahkan untuk meninjau hasilnya di dashboard.",
  ],
};
