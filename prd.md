# PRD — VibeKit (nama kerja)

> **Platform web untuk membantu pemula vibecoding: dari ide → pertanyaan klarifikasi → peta fitur → PRD → daftar task → implementasi oleh AI agent, dengan MCP sebagai jembatan ke agent (Claude Code, Codex, Antigravity, IDE).**
>
> Versi dokumen: 1.0 · Bahasa produk: Indonesia (default) · Status: siap dikerjakan

---

## 0. Cara Memakai Dokumen Ini (WAJIB DIBACA MODEL PENGEMBANG)

Dokumen ini ditulis agar bisa dibaca dan dieksekusi oleh model AI pembuat kode. Ikuti aturan berikut:

1. **Baca seluruh dokumen sebelum menulis kode.** Jangan mulai dari tengah.
2. **Kerjakan berurutan sesuai §18 (Rencana Build).** Satu task = satu perubahan kecil yang bisa diverifikasi = satu commit.
3. **Jangan mengarang API library.** Sebelum memakai library (MCP SDK, Better Auth, Drizzle, React Flow, dnd-kit, dll.), baca dokumentasi resmi versi terbaru dan pakai API yang benar-benar ada. Catat versi yang dipakai di `DECISIONS.md`.
4. **Jika dua bagian dokumen bertentangan,** bagian yang lebih spesifik menang. Jika masih ambigu, ambil default di §21 dan catat keputusannya di `DECISIONS.md`.
5. **Setelah setiap task,** jalankan `pnpm typecheck && pnpm lint && pnpm test`. Jangan lanjut jika gagal.
6. **Jangan menyalin** kode, teks, aset, logo, atau desain dari produk lain (termasuk produk referensi). Alur kerja boleh mirip; implementasi, nama, dan tampilan harus orisinal.
7. Semua teks antarmuka, pesan error ke pengguna, dan instruksi yang dikembalikan tool MCP memakai **Bahasa Indonesia**, kecuali project diatur ke `en`.

---

## 1. Ringkasan Produk

VibeKit adalah aplikasi web + server MCP remote. Pengguna (pemula vibecoding) menuliskan ide aplikasi. VibeKit memandu prosesnya menjadi dokumen dan task terstruktur, sementara **"otak" (AI yang berpikir dan menulis kode) adalah agent milik pengguna** (Claude Code, Codex, Antigravity, dll.) yang terhubung lewat MCP.

**Prinsip utama:**
- **Agent = otak.** Agent yang membuat pertanyaan, struktur fitur, PRD, task, dan kode.
- **VibeKit = tangan + memori + pemandu.** Menyimpan semua data, memvalidasi format, mengembalikan instruksi "langkah berikutnya", dan menampilkan dashboard.
- **Server tidak bisa memerintah agent.** Agent yang memanggil tool. Alur dijaga lewat teks balasan tool + file aturan agent (`AGENTS.md` / `CLAUDE.md` / `GEMINI.md`) yang dihasilkan VibeKit.
- **VibeKit tidak menyentuh kode pengguna.** Kode ditulis agent di komputer pengguna. VibeKit hanya menyimpan ide, struktur, PRD, task, dan status.
- **VibeKit tidak membayar biaya AI.** Tidak ada pemanggilan LLM dari server VibeKit.

---

## 2. Tujuan, Non-Tujuan, Metrik

### 2.1 Tujuan
- G1. Pemula bisa dari ide sampai daftar task siap kerja tanpa menulis PRD sendiri.
- G2. Agent dapat menjalankan seluruh alur hanya lewat MCP, tanpa copy-paste manual.
- G3. Dashboard menampilkan progres secara hampir real-time (polling).
- G4. Terhubung ke minimal Claude Code dan satu harness lain (uji kompatibilitas §19).
- G5. Bisa dihosting gratis (Vercel + Neon) dan diakses dari mana saja.

### 2.2 Non-Tujuan (MVP)
- Tidak menjalankan LLM di server. Tidak mengedit atau menyimpan kode sumber pengguna.
- Tidak ada pembayaran, tim/kolaborasi, atau OAuth untuk MCP (lihat roadmap §21).
- Tidak ada aplikasi mobile native (web responsif saja).

### 2.3 Metrik keberhasilan MVP
- Smoke test otomatis (`scripts/smoke-mcp.ts`) menjalankan alur penuh ide → task selesai dengan hasil lulus.
- ≥ 1 project nyata diselesaikan end-to-end lewat Claude Code.
- Waktu respons tool MCP (selain `get_next_task`) < 800 ms pada hosting gratis (p95, tanpa cold start).

---

## 3. Pengguna

| Persona | Deskripsi | Kebutuhan |
|---|---|---|
| **Pemula Vibecoder** (utama) | Punya ide aplikasi, belum bisa menulis spesifikasi | Dituntun langkah demi langkah, bahasa sederhana |
| **Developer berpengalaman** | Mau spesifikasi + task cepat untuk agent | Bisa edit struktur/PRD/task, token API, kontrol penuh |

---

## 4. Konsep Inti & Arsitektur

```
 ┌───────────────┐   HTTPS (Streamable HTTP, Bearer token)   ┌──────────────────────────┐
 │ Agent harness │ ────────────────────────────────────────▶ │  VibeKit (Next.js)       │
 │ Claude Code / │ ◀──────────────────────────────────────── │  /api/mcp  (server MCP)  │
 │ Codex / dll.  │      hasil tool + LANGKAH_BERIKUTNYA       │  /app/*    (dashboard)   │
 └──────┬────────┘                                            │  Postgres (Neon)         │
        │ menulis kode                                        └────────────▲─────────────┘
        ▼                                                                  │ login + polling
 ┌───────────────┐                                                  ┌──────┴───────┐
 │ Laptop user   │                                                  │ Browser user │
 │ (repo proyek) │                                                  │ (dashboard)  │
 └───────────────┘                                                  └──────────────┘
```

**Dua pintu masuk ke project:**
- **A. Dari agent:** user mengetik di agent "pakai VibeKit, aku mau bikin X" → agent memanggil `start_project`.
- **B. Dari web:** user menulis ide di dashboard → project dibuat → dashboard menampilkan **prompt awal** (siap salin) untuk ditempel ke agent: *"Gunakan tool VibeKit. Lanjutkan project `<project_id>`: panggil `get_project_status`, lalu ikuti LANGKAH_BERIKUTNYA."*

**Memori agent antar-sesi:** setelah `start_project`/lanjut project, agent menulis `.vibekit/project.json` di repo pengguna berisi `{ "project_id": "<uuid>" }` (diperintahkan oleh `AGENTS.md` dan teks balasan tool) agar sesi baru tahu project mana yang dilanjutkan.

---

## 5. Tech Stack (TERKUNCI — jangan ganti tanpa catatan di DECISIONS.md)

| Lapisan | Pilihan |
|---|---|
| Framework | Next.js (App Router, versi stabil terbaru) + TypeScript `strict: true` |
| UI | Tailwind CSS + shadcn/ui + lucide-react |
| Mind map | `@xyflow/react` (React Flow) |
| Kanban drag & drop | `@dnd-kit/core` + `@dnd-kit/sortable` |
| Markdown render | `react-markdown` + `remark-gfm` (tanpa raw HTML) |
| Database | PostgreSQL (Neon, free tier) |
| ORM & migrasi | Drizzle ORM + drizzle-kit |
| Driver database | **node-postgres (`pg`)** lewat `drizzle-orm/node-postgres` dengan `Pool` (`max: 5`). **JANGAN** memakai driver HTTP `neon-http`: tidak mendukung transaksi interaktif yang wajib di §16 poin 3-4 (`get_next_task`, `save_structure`, dll.). |
| Validasi | Zod (satu sumber kebenaran untuk skema MCP, API, dan form) |
| Auth dashboard | Better Auth (email+password; GitHub opsional) |
| MCP server | `@modelcontextprotocol/sdk` (TypeScript), transport **Streamable HTTP, stateless**, di route handler Next.js `app/api/mcp/route.ts` (`runtime = "nodejs"`) |
| Data fetching klien | TanStack Query (polling 3 detik) |
| Rate limit | Upstash Ratelimit (opsional, env-driven); jika env kosong → no-op |
| Test | Vitest (unit/integrasi), Playwright (opsional e2e) |
| Package manager | pnpm |
| Hosting | Vercel (Hobby) + Neon |

> **Catatan:** nama paket dan API di atas harus diverifikasi ke dokumentasi terbaru saat implementasi. Jika sebuah paket berubah/ditinggalkan, pilih pengganti setara dan catat di `DECISIONS.md`.

---

## 6. Alur Pengguna End-to-End (Skenario: "program kasir sederhana")

1. **Setup (sekali):** user daftar/login → `/app/connect` → buat token API → salin perintah konfigurasi untuk agent-nya → agent terhubung ke `/api/mcp`.
2. **Ide:** user mengetik ide. (Pintu A: lewat agent. Pintu B: lewat web.)
3. **Pertanyaan:** agent membuat 5 pertanyaan → `save_questions`. User membuka link project di web, menjawab (chip pilihan cepat / teks / "Lainnya" / Lewati), klik **Bikin Struktur**, lalu kembali ke agent dan mengetik "lanjut".
4. **Struktur:** agent `get_answers` → menyusun fitur + sub-fitur + fase → `save_structure`. Dashboard menampilkan **peta (mind map)**. User boleh mengedit.
5. **PRD:** agent menulis 7 bagian PRD lewat `save_prd_section`. User membaca/mengedit di tab PRD.
6. **Task:** agent memecah PRD menjadi task → `create_tasks`. Muncul di **kanban**.
7. **Implementasi (loop):** agent `get_next_task` → menulis kode di laptop user → `complete_task` / `fail_task` → ulangi. Kartu pindah kolom otomatis di dashboard.
8. **Selesai:** semua task `done` → project `done`.

---

## 7. State Machine

### 7.1 Tahap project (`projects.stage`)
`idea` → `questions` → `structure` → `prd` → `tasks` → `implementation` → `done`

| Dari | Ke | Pemicu |
|---|---|---|
| (baru) | `idea` | project dibuat dari web (pintu B) |
| `idea` / (baru dari agent) | `questions` | `start_project` selesai atau `save_questions` sukses |
| `questions` | `structure` | user menekan "Bikin Struktur" (`answers_submitted_at` terisi) **dan** agent memanggil `save_structure` |
| `structure` | `prd` | `save_structure` sukses |
| `prd` | `tasks` | `create_tasks` sukses |
| `tasks` | `implementation` | `get_next_task` pertama berhasil |
| `implementation` | `done` | semua task `done` |

Tool yang dipanggil di tahap yang salah → error `FORBIDDEN_STAGE` dengan petunjuk tahap yang benar. Perpindahan mundur hanya lewat dashboard (user mengedit struktur/PRD/task) dan tidak menghapus data lain.

### 7.2 Status task (`tasks.status`)
`todo` → `in_progress` → `done` | `failed`; `failed` → `todo` (retry, via dashboard atau `get_next_task` jika `retryable`).
- Task `in_progress` lebih dari **2 jam** (`claimed_at`) dianggap basi dan boleh diambil ulang oleh `get_next_task`.

---

## 8. Fitur & Kriteria Penerimaan

### F1. Akun & Autentikasi
- Daftar, login, logout (email + password). Sesi cookie httpOnly.
- **AC:** halaman `/app/*` mengarahkan ke `/login` jika belum login; password minimal 8 karakter; error ditampilkan jelas.

### F2. Token API
- Buat token (nama bebas), tampil **sekali**, daftar token (nama, prefix, terakhir dipakai, dibuat), cabut token.
- Format: `vk_` + 32 byte acak base64url. Disimpan sebagai **hash SHA-256**; prefix 8 karakter pertama disimpan untuk tampilan.
- **AC:** token yang dicabut langsung ditolak (401) di `/api/mcp`; token asli tidak pernah tersimpan atau tampil lagi setelah dialog ditutup.

### F3. Server MCP Remote
- Endpoint `POST /api/mcp` (Streamable HTTP, stateless), autentikasi `Authorization: Bearer vk_...`.
- Mengekspos tools, resources, dan prompt (§9).
- **AC:** klien MCP resmi bisa `initialize`, `tools/list`, dan memanggil tool; tanpa/dengan token salah → 401; semua tool memeriksa kepemilikan project.

### F4. Project & Ide
- Buat project dari web (ide teks 10–2000 karakter, bahasa, template opsional) atau lewat `start_project`.
- Daftar project (judul, tahap, progres task, terakhir diubah), buka, ganti nama, hapus (dengan konfirmasi).
- **AC:** judul project dibuat otomatis dari 60 karakter pertama ide jika kosong; hapus project menghapus seluruh data terkait (cascade).

### F5. Pertanyaan Klarifikasi
- Agent membuat 3–7 pertanyaan (default 5); tipe `text`, `single_select`, `multi_select`; selalu ada opsi "Lainnya" (isian bebas) kecuali `allow_other=false`.
- Halaman web: setiap pertanyaan bisa dijawab atau **Lewati**; indikator progres `n/total`; autosave dengan label "Tersimpan"; tombol **Bikin Struktur** aktif jika ≥ 1 pertanyaan terjawab atau semua dilewati.
- **AC:** jawaban tersimpan otomatis (debounce 600 ms); setelah submit, halaman menampilkan instruksi "Kembali ke agent dan ketik: lanjut"; `get_answers` mengembalikan `pending` sebelum submit.

### F6. Peta Fitur (Mind Map)
- Node akar (nama proyek) → node fitur utama (badge FASE 1–4) → panel sub-fitur (3 teratas + "Lihat semua (n)").
- Edit di dashboard: ubah judul/deskripsi/fase/prioritas, tambah/hapus fitur & sub-fitur, ubah urutan.
- Kontrol zoom +/−/fit; tata letak otomatis kiri→kanan.
- **AC:** struktur dari agent muncul < 5 detik setelah `save_structure`; edit manual tersimpan dan terbaca oleh `get_structure`.

### F7. PRD
- 7 bagian tetap: `overview`, `requirements`, `core_features`, `user_flow`, `architecture`, `database_schema`, `tech_stack`.
- Tampilan dua kolom (daftar isi + isi), mode baca/edit, riwayat revisi per bagian (versi, waktu, penulis: agent/user), unduh `prd.md` gabungan.
- **AC:** `save_prd_section` menaikkan versi dan menyimpan revisi lama; edit manual user menandai `updated_by = user`; `get_prd` selalu mengembalikan versi terbaru.

### F8. Task & Kanban
- Kolom: **Belum mulai · Dikerjakan · Selesai · Gagal**. Kartu: judul, fitur induk, fase, prioritas (Utama/Penting/Opsional), ID (T-001).
- Filter per fitur, pilih banyak + ubah status massal, drawer detail (deskripsi, acceptance criteria, ringkasan hasil, alasan gagal, file diubah, riwayat), tambah/edit/hapus task manual, seret kartu antar kolom.
- Bar progres `selesai/total`.
- **AC:** `complete_task`/`fail_task` memindahkan kartu di dashboard < 5 detik; urutan prioritas `get_next_task` sesuai §9.4.

### F9. Implementasi Loop (MCP)
- `get_next_task` memberi task berikutnya **beserta konteks** (PRD relevan, tech stack, aturan kerja).
- **AC:** task dengan `depends_on` belum selesai tidak pernah dikembalikan; dua panggilan berurutan tidak mengembalikan task yang sama selama `in_progress`.

### F10. Koneksi Agent & File Aturan
- Halaman `/app/connect`: buat token + panduan konfigurasi per harness + tombol salin "prompt awal".
- Unduh file aturan agent (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`) berisi alur wajib (lihat Lampiran A) yang sudah terisi `project_id`.
- **AC:** file aturan yang diunduh memuat project_id yang benar dan urutan tool lengkap.

### F11. Template Starter (opsional, Fase akhir)
- Daftar template (nama, deskripsi, stack, repo URL, gratis/berbayar-label saja). Memilih template mengunci tech stack di PRD dan menambahkan instruksi "clone template" pada task pertama.
- **AC:** jika `template_slug` ada, `get_next_task` untuk task pertama menyertakan URL repo dan langkah clone.

### F12. Aktivitas & Live Update
- Tabel `events` mencatat tiap perubahan; dashboard polling `GET /api/app/projects/:id/events?after=<id>` tiap 3 detik dan memperbarui data terkait.
- **AC:** tanpa reload, perubahan dari agent tampil ≤ 5 detik.

---

## 9. Spesifikasi MCP

### 9.1 Aturan umum
- Transport: Streamable HTTP, **stateless** (tiap request berdiri sendiri; tanpa sesi server). Validasi header `Origin` jika ada (tolak origin tak dikenal pada konteks browser).
- Auth: `Authorization: Bearer vk_...` → cari `token_hash` → `user_id`. Gagal → HTTP 401 + `WWW-Authenticate: Bearer`.
- Semua input divalidasi Zod. Skema Zod yang sama dipakai untuk mendefinisikan `inputSchema` tool.
- Setiap tool (kecuali `start_project`, `list_projects`) menerima `project_id` (uuid) dan **wajib** memeriksa `projects.user_id === user_id dari token` (jika token punya `project_id` terbatas, harus sama).
- **Format balasan standar** (teks, ditambah `structuredContent` berisi objek yang sama):

```
STATUS: ok
RINGKASAN: <satu kalimat apa yang terjadi>
DATA:
<JSON ringkas>
LANGKAH_BERIKUTNYA:
<instruksi jelas untuk agent, bernomor, memakai nama tool persis>
```

- **Format error** (`isError: true`):

```
STATUS: error
KODE: VALIDATION_FAILED | NOT_FOUND | FORBIDDEN_STAGE | CONFLICT | RATE_LIMITED | UNAUTHORIZED
MASALAH: <penjelasan; untuk validasi: daftar "path: pesan">
PERBAIKI: <apa yang harus dilakukan agent>
CONTOH_BENAR:
<contoh JSON minimal yang valid>
```

- Batas ukuran: string pendek ≤ 300 karakter, deskripsi ≤ 2000, konten PRD per bagian ≤ 60.000, total body request ≤ 1 MB.
- Semua tool **idempoten** bila memungkinkan (memanggil dua kali dengan data sama tidak merusak data).

### 9.2 Tools

> Notasi skema: TypeScript/Zod ringkas. `uuid` = string UUID.

#### `list_projects`
- Input: `{}` · Output: maksimal 20 project terbaru milik user `{id, title, stage, progress}`.

#### `start_project`
- Input: `{ idea: string(10..2000), language?: "id"|"en" = "id", template_slug?: string }`
- Aksi: buat project, `stage = questions`.
- Output: `{ project_id, url }`.
- LANGKAH_BERIKUTNYA: (1) tulis `.vibekit/project.json` berisi project_id; (2) buat pertanyaan klarifikasi sesuai §10.1; (3) panggil `save_questions`.

#### `get_project_status`
- Input: `{ project_id }`
- Output: `{ title, idea, stage, language, template, counts: {todo,in_progress,done,failed}, answers_submitted: boolean, prd_sections_done: string[], prd_sections_missing: string[] }`
- LANGKAH_BERIKUTNYA: dipilih berdasarkan `stage` (lihat §10.6). Ini tool yang dipanggil agent setiap melanjutkan sesi.

#### `save_questions`
- Input:
```ts
{
  project_id: uuid,
  questions: Array<{
    key: string,            // kebab-case unik, mis. "pengguna-utama"
    text: string(5..300),
    type: "text" | "single_select" | "multi_select",
    options?: string(1..40)[],   // 2..6 item; wajib untuk *_select
    allow_other?: boolean = true,
    max_select?: number          // hanya multi_select
  }>(3..7)
}
```
- Aturan: boleh menimpa pertanyaan lama **hanya jika belum ada jawaban**; jika sudah → `CONFLICT`.
- Output: `{ question_count, answer_url }`.
- LANGKAH_BERIKUTNYA: beri tahu user membuka `answer_url`, menjawab, menekan "Bikin Struktur", lalu mengetik "lanjut". **Jangan lanjut sebelum user bilang lanjut.** Setelah itu panggil `get_answers`.

#### `get_answers`
- Input: `{ project_id }`
- Output: `{ status: "pending" | "answered", answers: [{ key, text, type, answer: string | string[] | null, skipped: boolean }] }`
- Jika `pending`: LANGKAH_BERIKUTNYA = minta user menyelesaikan form di web, jangan membuat jawaban sendiri.
- Jika `answered`: LANGKAH_BERIKUTNYA = susun struktur sesuai §10.2 → `save_structure`.

#### `save_structure`
- Input: `{ project_id, summary?: string(≤1000), features: Feature[] }` — skema `Feature` di §11.1.
- Validasi: 3–12 fitur; tiap fitur 1–8 sub-fitur; key unik (kebab-case); fase ∈ 1..4 dan minimal satu fitur di fase 1.
- Semantik: **mengganti seluruh struktur** (replace). Jika sudah ada task → `CONFLICT` (minta user menghapus task atau mengedit lewat dashboard).
- Aksi: `stage = prd`.
- LANGKAH_BERIKUTNYA: tulis PRD per bagian sesuai §10.3, mulai dari `overview`.

#### `get_structure`
- Input: `{ project_id }` · Output: `{ summary, features }` (termasuk hasil edit user).

#### `save_prd_section`
- Input: `{ project_id, section: "overview"|"requirements"|"core_features"|"user_flow"|"architecture"|"database_schema"|"tech_stack", content_markdown: string(50..60000) }`
- Aksi: upsert; versi +1; simpan revisi lama ke `prd_revisions`.
- Output: `{ section, version, done: string[], missing: string[] }`
- LANGKAH_BERIKUTNYA: bagian berikutnya yang `missing`; jika kosong → buat task sesuai §10.4.

#### `get_prd`
- Input: `{ project_id, section?: string }` · Output: seluruh bagian (atau satu) terbaru.

#### `create_tasks`
- Input: `{ project_id, mode?: "append"|"replace" = "append", tasks: Task[](1..100) }` — skema `Task` di §11.2.
- Validasi: `key` unik `T-001`..; `feature_key` dan `sub_feature_key` ada di struktur; `depends_on` merujuk task yang ada dan **tidak membentuk siklus**; `replace` hanya jika tidak ada task `in_progress`/`done`.
- Aksi: `stage = tasks`.
- LANGKAH_BERIKUTNYA: panggil `get_next_task` dan mulai implementasi sesuai §10.5.

#### `get_next_task`
- Input: `{ project_id }`
- Pemilihan (berurutan): status `todo` (atau `failed` dengan `retryable`, atau `in_progress` basi >2 jam) → semua `depends_on` berstatus `done` → `phase` terkecil → prioritas (`high` > `medium` > `low`) → `position` terkecil.
- Aksi atomik: tandai `in_progress`, isi `claimed_at`, `attempts += 1` (gunakan transaksi + `SELECT ... FOR UPDATE SKIP LOCKED`). Pertama kali → `stage = implementation`.
- Output: `{ task: {...}, context: { project_title, tech_stack, relevant_prd: {requirements, core_features_excerpt}, template: {repo_url?}, rules: string[] } }`
- Jika tidak ada task tersedia: `{ task: null, reason: "all_done" | "blocked" | "waiting_in_progress" }` dengan langkah yang sesuai.

#### `complete_task`
- Input: `{ project_id, task_key, summary: string(10..1500), files_changed?: string[](≤50) }`
- Aksi: `done`, simpan ringkasan. Jika semua task `done` → `stage = done`.
- LANGKAH_BERIKUTNYA: panggil `get_next_task` lagi, kecuali project selesai.

#### `fail_task`
- Input: `{ project_id, task_key, reason: string(10..1500), retryable?: boolean = true }`
- Aksi: `failed`, simpan alasan.
- LANGKAH_BERIKUTNYA: lanjut ke task lain via `get_next_task`; jika `retryable=false`, minta bantuan user.

#### `list_tasks`
- Input: `{ project_id, status?: "todo"|"in_progress"|"done"|"failed" }` · Output: daftar ringkas task.

### 9.3 Resources (baca saja)
- `vibekit://project/{project_id}/prd` · `vibekit://project/{project_id}/structure` · `vibekit://project/{project_id}/tasks` (markdown/JSON).

### 9.4 Prompts
- `mulai-project` (argumen: `idea`): menghasilkan pesan pengguna siap pakai: "Gunakan tool VibeKit untuk memulai project: {idea}. Ikuti LANGKAH_BERIKUTNYA di setiap balasan tool."

---

## 10. Template Instruksi (dikembalikan di LANGKAH_BERIKUTNYA)

Simpan sebagai konstanta terpisah di `src/lib/mcp/instructions/*.ts`, dengan fungsi yang menerima `{language, ...}`. Teks di bawah adalah **isi baku** (Bahasa Indonesia).

### 10.1 Setelah `start_project` — membuat pertanyaan
```
1. Tulis file .vibekit/project.json di root repo: {"project_id":"<id>"}.
2. Buat 5 pertanyaan klarifikasi yang spesifik untuk ide ini, dalam bahasa sederhana untuk pemula.
   Wajib mencakup 5 topik ini (susun kalimatmu sendiri sesuai ide):
   a. Siapa pengguna utama dan bagaimana mereka mengatasi masalah ini sekarang (type: text).
   b. Aksi pertama yang harus selesai saat pengguna membuka aplikasi (single_select, 4-5 opsi).
   c. Tiga fitur yang paling wajib ada (multi_select, 4-6 opsi, max_select 3).
   d. Apa yang membuat aplikasi ini lebih baik dari cara sekarang (multi_select, 4-6 opsi).
   e. Apa yang membuat pengguna kembali memakai aplikasi ini (multi_select, 4-6 opsi).
3. Opsi harus pendek (maks 40 karakter) dan relevan dengan ide, bukan generik.
4. Panggil save_questions dengan project_id dan daftar pertanyaan.
```

### 10.2 Setelah `get_answers` (answered) — menyusun struktur
```
1. Baca idea dan semua jawaban. Jawaban yang dilewati: ambil asumsi paling masuk akal.
2. Susun 4-8 fitur utama, tiap fitur 2-5 sub-fitur. Beri fase 1-4:
   - Fase 1 = fondasi yang membuat produk bisa dipakai pertama kali (inti alur utama + autentikasi jika perlu).
   - Fase 2 = melengkapi fitur inti. Fase 3 = laporan/keamanan/nilai tambah. Fase 4 = penyesuaian & polesan.
3. Judul fitur singkat (maks 4 kata), deskripsi satu kalimat. key kebab-case unik.
4. Jangan menambahkan fitur yang tidak didukung ide atau jawaban user.
5. Panggil save_structure. Jika ada error validasi, perbaiki sesuai PERBAIKI dan panggil ulang.
```

### 10.3 Setelah `save_structure` — menulis PRD
```
Tulis PRD dalam 7 bagian, satu panggilan save_prd_section per bagian, urutan ini:
overview, requirements, core_features, user_flow, architecture, database_schema, tech_stack.
Panduan isi:
- overview: tujuan, masalah, target pengguna, ringkasan solusi.
- requirements: Fungsional (daftar), Non-fungsional (kinerja, keamanan, kompatibilitas), Batasan.
- core_features: per fase, per fitur, dengan sub-fitur dan kriteria penerimaan.
- user_flow: alur langkah demi langkah per peran pengguna.
- architecture: komponen, alur data, struktur folder.
- database_schema: tabel, kolom, tipe, relasi, indeks.
- tech_stack: teknologi + alasan. Jika project memakai template, WAJIB pakai stack template (lihat context.template).
Gunakan markdown. Konsisten dengan struktur dari get_structure. Jangan mengarang fitur di luar struktur.
```

### 10.4 Setelah PRD lengkap — membuat task
```
1. Panggil get_prd dan get_structure.
2. Pecah menjadi task kecil: tiap task = satu perubahan yang bisa diverifikasi, ~15-60 menit kerja agent.
3. Isi tiap task: key (T-001...), title (kata kerja, spesifik), description (apa & di mana), feature_key,
   sub_feature_key, phase, priority (high=Utama, medium=Penting, low=Opsional), acceptance_criteria (1-8 butir
   yang bisa dicek), depends_on bila perlu.
4. Task pertama di fase 1 harus "setup proyek" (inisialisasi repo, tech stack, struktur folder).
   Urutkan sehingga fondasi (database, auth) lebih dulu dari fitur yang memakainya.
5. Panggil create_tasks (maksimal 100 per panggilan; pecah jika lebih).
```

### 10.5 Loop implementasi (di `get_next_task` dan `complete_task`)
```
1. Kerjakan HANYA task yang diberikan. Ikuti context.tech_stack dan context.rules.
2. Setelah selesai, jalankan pengecekan proyek (build/lint/test jika ada). Pastikan acceptance_criteria terpenuhi.
3. Berhasil -> complete_task (summary + files_changed). Gagal setelah dicoba wajar -> fail_task (alasan jelas).
4. Panggil get_next_task lagi. Berhenti hanya jika task=null (all_done) atau butuh keputusan user.
5. Jangan mengubah struktur/PRD/task lewat tool; jika ada masalah desain, jelaskan ke user.
```
`context.rules` (array, baku): "Jangan mengubah file di luar lingkup task.", "Jangan menyimpan rahasia (API key) di kode atau repo.", "Commit kecil dengan pesan jelas setelah task selesai.", "Jika persyaratan ambigu, pilih opsi paling sederhana dan tulis asumsinya di summary."

### 10.6 `get_project_status` — pemetaan tahap → langkah
| stage | LANGKAH_BERIKUTNYA |
|---|---|
| `idea` / `questions` (belum ada pertanyaan) | buat pertanyaan (§10.1) |
| `questions` (ada pertanyaan, belum submit) | minta user menjawab di web, jangan lanjut |
| `questions` (sudah submit) | `get_answers` lalu susun struktur (§10.2) |
| `structure` / `prd` (PRD belum lengkap) | lanjutkan bagian PRD yang `missing` |
| `prd` (PRD lengkap) | buat task (§10.4) |
| `tasks` / `implementation` | `get_next_task` (§10.5) |
| `done` | beri tahu user project selesai |

---

## 11. Skema Data JSON

### 11.1 Feature (untuk `save_structure`)
```json
{
  "key": "layar-kasir",
  "title": "Layar Kasir",
  "description": "Antarmuka utama untuk mencatat penjualan.",
  "phase": 1,
  "priority": "high",
  "sub_features": [
    { "key": "pilih-barang", "title": "Pilih Barang", "description": "Cari dan tambahkan barang ke keranjang." },
    { "key": "hitung-total", "title": "Hitung Total Belanja", "description": "Hitung subtotal, pajak, dan total otomatis." }
  ]
}
```
Zod: `key` regex `^[a-z0-9]+(-[a-z0-9]+)*$` (≤60); `title` 2..60; `description` ≤300; `phase` int 1..4; `priority` enum `high|medium|low`; `sub_features` 1..8.

### 11.2 Task (untuk `create_tasks`)
```json
{
  "key": "T-007",
  "title": "Bangun halaman daftar barang dengan data dari database",
  "description": "Buat halaman /barang yang menampilkan daftar barang dengan pencarian. Gunakan komponen tabel yang ada.",
  "feature_key": "stok-barang",
  "sub_feature_key": "daftar-cari-barang",
  "phase": 2,
  "priority": "high",
  "acceptance_criteria": [
    "Halaman menampilkan nama, harga (format rupiah), dan sisa stok",
    "Pencarian memfilter daftar saat mengetik",
    "Tampil pesan 'Belum ada barang' jika kosong"
  ],
  "depends_on": ["T-003", "T-006"]
}
```
Zod: `key` regex `^T-\d{3}$`; `title` 5..120; `description` 10..2000; `acceptance_criteria` 1..8 item (5..200 karakter).

---

## 12. Skema Database (PostgreSQL + Drizzle)

Tabel `users`, `sessions`, `accounts`, `verifications` dikelola Better Auth (generate lewat CLI-nya). Semua tabel di bawah memakai `id uuid primary key default gen_random_uuid()` kecuali disebut lain, dan `created_at timestamptz default now()`.

| Tabel | Kolom penting | Catatan |
|---|---|---|
| `api_tokens` | `user_id` fk, `name`, `prefix` (8 char), `token_hash` (unique, sha256 hex), `project_id` fk null, `last_used_at`, `revoked_at` | token aktif = `revoked_at is null` |
| `projects` | `user_id` fk, `title`, `idea`, `language` ('id'), `stage` enum, `template_slug` null, `summary` null, `answers_submitted_at` null, `updated_at` | index `(user_id, updated_at desc)` |
| `questions` | `project_id` fk cascade, `key`, `position` int, `text`, `type` enum, `options` jsonb, `allow_other` bool, `max_select` int null | unique `(project_id, key)` |
| `answers` | `question_id` fk cascade unique, `value` jsonb (string \| string[]), `skipped` bool, `answered_at` | |
| `features` | `project_id` fk cascade, `parent_id` fk self null (null = fitur utama), `key`, `title`, `description`, `phase` int, `priority` enum, `position` int | unique `(project_id, key)` |
| `prd_sections` | `project_id` fk cascade, `section` text, `content` text, `version` int, `updated_by` ('agent'\|'user'), `updated_at` | unique `(project_id, section)` |
| `prd_revisions` | `project_id` fk cascade, `section`, `content`, `version`, `created_by` | arsip versi lama |
| `tasks` | `project_id` fk cascade, `key`, `title`, `description`, `feature_key`, `sub_feature_key` null, `phase`, `priority` enum, `acceptance_criteria` jsonb, `depends_on` jsonb (string[]), `status` enum (todo, in_progress, done, failed), `claimed_at` null, `completed_at` null, `result_summary` null, `files_changed` jsonb null, `fail_reason` null, `retryable` bool default true, `attempts` int default 0, `position` int | unique `(project_id, key)`; index `(project_id, status)` |
| `events` | `id bigserial pk`, `project_id` fk cascade, `type` text, `payload` jsonb | index `(project_id, id)` |
| `templates` | `slug` unique, `name`, `description`, `stack` jsonb, `repo_url`, `is_free` bool, `version`, `sort_order` int, `active` bool | di-seed dari file |

Aturan: semua query data project **wajib** disaring `user_id` pemilik (lewat join ke `projects`). Setiap penulisan penting menambahkan baris `events` dalam transaksi yang sama.

---

## 13. API Dashboard (Route Handler, wajib sesi login)

| Method & path | Fungsi |
|---|---|
| `GET /api/app/projects` · `POST /api/app/projects` | daftar · buat project (`idea`, `language`, `template_slug?`) |
| `GET/PATCH/DELETE /api/app/projects/:id` | detail lengkap · ubah judul · hapus |
| `PUT /api/app/projects/:id/answers` | simpan jawaban (autosave) `{key, value, skipped}` |
| `POST /api/app/projects/:id/answers/submit` | set `answers_submitted_at` |
| `PUT /api/app/projects/:id/structure` | simpan hasil edit mind map |
| `PUT /api/app/projects/:id/prd/:section` | edit PRD manual (versi +1, `updated_by=user`) |
| `GET /api/app/projects/:id/prd.md` | unduh PRD gabungan |
| `POST/PATCH/DELETE /api/app/projects/:id/tasks[/:key]` | tambah/ubah (termasuk status massal)/hapus task |
| `GET /api/app/projects/:id/events?after=` | polling perubahan |
| `GET/POST/DELETE /api/app/tokens[/:id]` | kelola token |
| `GET /api/app/projects/:id/agent-rules?format=agents\|claude\|gemini` | unduh file aturan agent |
| `GET /api/app/templates` | daftar template aktif |

Semua input divalidasi Zod; error JSON `{ error: { code, message } }`.

---

## 14. Keamanan & Privasi

- Token: dibuat dengan `crypto.randomBytes(32)`; simpan hanya hash SHA-256; bandingkan dengan constant-time; tampil sekali; bisa dicabut; update `last_used_at` (maks sekali per menit agar hemat tulis).
- Otorisasi: setiap query dibatasi `user_id`; uji otomatis bahwa user A tidak bisa membaca/menulis project user B lewat MCP maupun API.
- Rate limit: 60 request/menit per token pada `/api/mcp` (jika Upstash dikonfigurasi); balas `RATE_LIMITED`.
- Batas per akun (default): 10 project, 500 task per project.
- Isi konten (ide, PRD, task, ringkasan) diperlakukan sebagai **data**: render markdown tanpa HTML mentah; escape semua output; jangan eksekusi apa pun dari konten.
- Jangan pernah log token atau isi header `Authorization`.
- Cookie sesi: httpOnly, secure, sameSite=lax; proteksi CSRF untuk mutasi dashboard (bawaan Better Auth/Next).
- Variabel rahasia hanya di env server; tidak ada rahasia di klien.
- Peringatan UI di halaman token: "Jangan bagikan token. Jangan commit ke repo."
- Privasi: hanya data yang dikirim agent via tool yang disimpan; tidak ada kode sumber. Sediakan hapus project & hapus akun.

---

## 15. Spesifikasi UI/UX

### 15.1 Prinsip
Tema gelap default (dukung terang), bahasa sederhana untuk pemula, responsif (≥ 360 px), semua status kosong/loading/error punya tampilan jelas, aksesibel (kontras, fokus keyboard, label ARIA).

### 15.2 Design tokens (orisinal, boleh disesuaikan)
- Latar `#0B1020`, permukaan `#131A2E`, garis `#232C47`, teks `#E6EAF5`, teks redup `#8B95B3`.
- Aksen `#22D3A6` (teal), peringatan `#F59E0B`, bahaya `#EF4444`, sukses `#22C55E`.
- Font: Inter (UI) + JetBrains Mono (kode/ID). Radius 12 px. Jarak kelipatan 4.

### 15.3 Peta halaman
| Route | Isi |
|---|---|
| `/` | landing singkat + tombol Masuk/Daftar |
| `/login`, `/register` | form auth |
| `/app` | daftar project + kotak "Mau bikin apa?" (ide, bahasa, template) |
| `/app/p/[id]` | redirect ke tab sesuai tahap |
| `/app/p/[id]/questions` | form pertanyaan |
| `/app/p/[id]/map` | mind map fitur |
| `/app/p/[id]/prd` | PRD |
| `/app/p/[id]/tasks` | kanban |
| `/app/connect` | token + panduan + prompt awal |
| `/app/settings` | akun, hapus akun |

### 15.4 Komponen kunci
- **Stepper** `Ide → Pertanyaan → Struktur → PRD → Task` (tahap aktif disorot; tahap belum tercapai nonaktif dengan tooltip).
- **Kotak ide:** textarea besar, pemilih bahasa, tombol Template (modal daftar template), tombol kirim.
- **Form pertanyaan:** chip pilihan (toggle), chip "+ Lainnya" membuka input, tombol "Lewati" per pertanyaan, label "Tersimpan n/5", tombol "Bikin Struktur".
- **Banner "Menunggu agent":** tampil saat tahap menunggu aksi agent, berisi prompt yang bisa disalin dan indikator polling.
- **Mind map:** React Flow, node kustom `RootNode`, `FeatureNode` (badge fase), `SubFeaturePanel` (3 item + "Lihat semua"); toolbar zoom; klik node → drawer edit.
- **PRD viewer:** daftar isi kiri (7 bagian, aktif disorot), konten markdown kanan, tombol Edit, tombol Riwayat, tombol Unduh.
- **Kanban:** 4 kolom dengan jumlah, kartu dapat diseret, filter fitur, mode pilih banyak, drawer detail, bar progres.
- **Halaman koneksi:** langkah 1 buat token, langkah 2 pilih harness (tab) dan salin konfigurasi (token terisi otomatis sekali tampil), langkah 3 salin prompt awal, unduh file aturan.

### 15.5 Kondisi khusus
- Kosong: ilustrasi sederhana + teks "Belum ada ... Menunggu agent."
- Error jaringan polling: banner kecil "Koneksi terputus, mencoba lagi…" tanpa memblokir UI.

---

## 16. Aturan untuk Model Pengembang (Vibecoding Rules)

1. TypeScript `strict`; tanpa `any` kecuali dibenarkan komentar. Satu sumber skema Zod untuk MCP/API/form (`src/lib/schemas`).
2. Pisahkan lapisan: **`src/core/*`** (logika domain murni: pemilihan task, validasi siklus, state machine), **`src/db/*`** (akses data), **`src/mcp/*`** (adaptor MCP tipis yang memanggil core), **`src/app/*`** (UI & API). Logika bisnis tidak boleh ditulis di route handler atau handler tool.
3. Semua penulisan yang menyentuh beberapa tabel memakai transaksi.
4. `get_next_task` wajib atomik (`FOR UPDATE SKIP LOCKED` atau setara) dan punya tes konkurensi.
5. Jangan memakai `localStorage` untuk data penting; sumber kebenaran = database.
6. Setiap tool MCP: skema input Zod, otorisasi pemilik, balasan format §9.1, tes unit + integrasi.
7. Pesan error harus berguna bagi **agent**: sebut path field, sebut perbaikan, sertakan contoh benar.
8. Jangan menambah fitur di luar PRD ini; catat ide tambahan di `IDEAS.md`.
9. Tulis `README.md` (setup lokal, env, perintah) dan `DECISIONS.md` (keputusan & versi library).
10. Hindari dependensi berat tanpa alasan. Jangan menambah layanan berbayar.
11. Jangan menaruh rahasia di repo. Sediakan `.env.example` lengkap.
12. Commit kecil, pesan format `feat|fix|chore|test(scope): ringkas`.

---

## 17. Struktur Folder & Environment

```
vibekit/
├─ AGENTS.md  CLAUDE.md  GEMINI.md        # aturan untuk agent yang membangun repo ini (salin Lampiran A, sesuaikan)
├─ DECISIONS.md  IDEAS.md  README.md  .env.example
├─ drizzle/                                # migrasi
├─ scripts/
│  ├─ smoke-mcp.ts                         # uji alur penuh lewat klien MCP
│  └─ seed-templates.ts
├─ src/
│  ├─ app/
│  │  ├─ (marketing)/page.tsx
│  │  ├─ (auth)/login|register/
│  │  ├─ app/ (dashboard, p/[id]/{questions,map,prd,tasks}, connect, settings)
│  │  └─ api/ (mcp/route.ts, app/**, auth/[...all]/route.ts)
│  ├─ core/        # state machine, task-picker, cycle-check, structure/task validators
│  ├─ db/          # schema.ts, client.ts, repositories/*
│  ├─ mcp/         # server.ts, tools/*.ts, resources.ts, prompts.ts, format.ts, instructions/*.ts
│  ├─ lib/         # auth.ts, tokens.ts, ratelimit.ts, schemas/*.ts, agent-rules.ts
│  └─ components/  # ui/, mindmap/, kanban/, prd/, questions/, connect/
└─ tests/          # unit/, integration/
```

**`.env.example`:**
```
DATABASE_URL=postgres://...            # Neon (pooled). Jika db:migrate bermasalah, pakai string direct (non-pooled) khusus saat migrasi
BETTER_AUTH_SECRET=                    # string acak panjang
BETTER_AUTH_URL=http://localhost:3000
NEXT_PUBLIC_APP_URL=http://localhost:3000
GITHUB_CLIENT_ID=                      # opsional
GITHUB_CLIENT_SECRET=                  # opsional
UPSTASH_REDIS_REST_URL=                # opsional (rate limit)
UPSTASH_REDIS_REST_TOKEN=              # opsional
```

---

## 18. Rencana Build (kerjakan berurutan; tiap butir = 1 commit)

**Definition of Done tiap milestone:** typecheck, lint, test lulus; fitur bisa dicoba manual; `DECISIONS.md` diperbarui.

### M0 — Fondasi
- [ ] Inisialisasi Next.js + TS strict + Tailwind + shadcn/ui + pnpm; skrip `typecheck`, `lint`, `test`.
- [ ] Setup Drizzle + koneksi Neon + `.env.example`; migrasi pertama berjalan.
- [ ] Layout dasar (tema gelap, tokens §15.2).

### M1 — Auth & Akun
- [ ] Better Auth email+password; halaman login/register; proteksi `/app/*`.
- [ ] Tabel `api_tokens`; halaman token (buat, tampil sekali, daftar, cabut). Tes unit `tokens.ts` (hash, prefix, verifikasi).

### M2 — Server MCP minimal + UJI KOMPATIBILITAS (kritis, lakukan lebih awal)
- [ ] `/api/mcp` Streamable HTTP stateless, auth Bearer, tool `ping` dan `list_projects`.
- [ ] Deploy awal ke Vercel; uji koneksi dari **Claude Code** dan **harness lain yang ingin didukung** memakai panduan §23-B. Catat hasilnya di `docs/compat.md` (tabel di §19.3).
- [ ] Jika harness tidak mendukung HTTP/header: siapkan jembatan `npx mcp-remote` dan dokumentasikan.

### M3 — Project & Pertanyaan
- [ ] Skema `projects`, `questions`, `answers`, `events`; CRUD project (web).
- [ ] Tool `start_project`, `get_project_status`, `save_questions`, `get_answers` + format balasan §9.1 + instruksi §10.1.
- [ ] Halaman pertanyaan (chip, autosave, lewati, submit) + banner "Menunggu agent" + polling events.

### M4 — Struktur & Mind Map
- [ ] Skema `features`; validator struktur (`core/`); tool `save_structure`, `get_structure`.
- [ ] Halaman peta (React Flow) + edit dasar (judul, deskripsi, fase, tambah/hapus).

### M5 — PRD
- [ ] Skema `prd_sections`, `prd_revisions`; tool `save_prd_section`, `get_prd`.
- [ ] Halaman PRD (TOC, baca, edit, riwayat, unduh).

### M6 — Task & Implementasi Loop
- [ ] Skema `tasks`; validator (unik, referensi, siklus); tool `create_tasks`, `list_tasks`.
- [ ] `core/task-picker` + tool `get_next_task` (atomik), `complete_task`, `fail_task`; tes konkurensi.
- [ ] Halaman kanban (drag, filter, massal, drawer, progres).

### M7 — Koneksi Agent & File Aturan
- [ ] Halaman `/app/connect` (token + panduan per harness + prompt awal).
- [ ] Generator `agent-rules` (Lampiran A) + endpoint unduh.
- [ ] Resources & prompt MCP (§9.3, §9.4).

### M8 — Kualitas & Keamanan
- [ ] Rate limit (opsional), batas per akun, tes otorisasi lintas user, sanitasi markdown, penanganan error global.
- [ ] `scripts/smoke-mcp.ts` lengkap (§19.2).

### M9 — Template & Polesan (opsional)
- [ ] Tabel `templates` + seed + modal pilih template + efek ke `tech_stack` dan task pertama.
- [ ] Polesan UI: skeleton, empty state, responsif mobile, aksesibilitas.

### M10 — Rilis
- [ ] Deploy produksi (§20), domain, cek env, jalankan smoke test terhadap produksi, tulis README akhir.

---

## 19. Pengujian

### 19.1 Unit (Vitest)
- `tokens`: format `vk_`, hash, verifikasi, tidak mengembalikan token asli.
- `core/validators`: struktur (batas jumlah, key unik/format, fase 1 wajib ada), task (key, referensi, **deteksi siklus**).
- `core/task-picker`: urutan fase → prioritas → posisi; menghormati `depends_on`; task basi >2 jam diambil ulang; `failed` retryable.
- `core/state-machine`: transisi sah/tidak sah.
- `mcp/format`: format sukses/error sesuai §9.1.

### 19.2 Integrasi & smoke (klien MCP resmi)
`scripts/smoke-mcp.ts` (argumen: `--url`, `--token`) menjalankan:
1. `tools/list` memuat semua tool §9.2.
2. `start_project` → `save_questions` → (simulasi submit lewat API dashboard) → `get_answers` = answered.
3. `save_structure` → 7× `save_prd_section` → `create_tasks` (≥ 5 task dengan dependensi).
4. Loop `get_next_task` → `complete_task` sampai `task=null (all_done)`; periksa stage `done`.
5. Uji negatif: token salah (401), project milik user lain (NOT_FOUND/FORBIDDEN), payload tidak valid (VALIDATION_FAILED memuat PERBAIKI + CONTOH_BENAR), tool di tahap salah (FORBIDDEN_STAGE).
6. Uji konkurensi: 5 pemanggil `get_next_task` paralel tidak pernah mendapat task yang sama.

### 19.3 Matriks kompatibilitas (isi di `docs/compat.md`)
| Harness | Transport didukung | Header Authorization | Hasil `tools/list` | Catatan/jembatan |
|---|---|---|---|---|
| Claude Code | HTTP | ya | ? | |
| Codex | ? | ? | ? | |
| Antigravity (CLI/IDE) | ? | ? | ? | |
| IDE lain (Cursor/VS Code/dll.) | ? | ? | ? | |

### 19.4 Uji manual wajib sebelum rilis
Jalankan satu project nyata ("kasir sederhana") dari agent sampai semua task selesai dan periksa dashboard ikut berubah.

---

## 20. Deployment (gratis)

1. Buat database Neon; salin `DATABASE_URL` (pooled).
2. Buat project Vercel dari repo; isi semua env §17; set `BETTER_AUTH_URL` dan `NEXT_PUBLIC_APP_URL` ke domain produksi.
3. Jalankan migrasi (`pnpm drizzle-kit migrate`) sebagai langkah build/deploy atau manual; jalankan `seed-templates`.
4. Pastikan route `/api/mcp` memakai `runtime = "nodejs"` dan `maxDuration` yang wajar.
5. Uji: login, buat token, `pnpm tsx scripts/smoke-mcp.ts --url https://<domain>/api/mcp --token vk_...`.
6. Pantau batas free tier (Vercel & Neon); cek syarat terbaru karena dapat berubah.

---

## 21. Asumsi Default, Roadmap, Pertanyaan Terbuka

**Asumsi default (boleh dipakai tanpa bertanya):**
- Nama kerja "VibeKit"; domain ditentukan pemilik. UI Bahasa Indonesia.
- Token user-wide (kolom `project_id` token disiapkan tetapi belum dipakai di UI).
- Polling 3 detik (bukan WebSocket/SSE) demi kompatibilitas serverless.
- Tanpa pembayaran, tanpa tim, tanpa OAuth MCP di MVP.
- Template: 3 contoh statis (Next.js fullstack, Expo mobile, Monorepo) bisa diganti pemilik.

**Roadmap pasca-MVP:** OAuth untuk MCP (klik "Connect"), SSE/WebSocket, kolaborasi tim, pembayaran template, ekspor ke GitHub Issues, mode non-web (server MCP lokal stdio dari logika `core/` yang sama).

**Pertanyaan terbuka (pemilik produk):** nama & domain final; daftar template resmi; batas akun gratis; perlu login GitHub atau cukup email.

---

## 22. Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Harness tidak mendukung MCP HTTP/header | Tidak bisa terhubung | Uji di M2; jembatan `mcp-remote`; dokumentasi per harness |
| Agent tidak mengikuti urutan alur | Data tidak lengkap | Teks LANGKAH_BERIKUTNYA, `get_project_status` pemandu, file aturan, validasi ketat + error informatif |
| Model berbeda → kualitas output berbeda | Struktur/PRD/task kurang baik | Instruksi baku §10, batas & validasi skema, user bisa edit semua |
| Dua agent mengambil task sama | Pekerjaan ganda | Klaim atomik `SKIP LOCKED` + tes konkurensi |
| Token bocor | Akses tak sah | Hash, tampil sekali, cabut, rate limit, peringatan UI |
| Batas free tier habis | Layanan terhenti | Pemantauan, batas per akun, rencana upgrade |
| Perubahan API library | Build rusak | Verifikasi dokumentasi, catat versi, kunci versi di `package.json` |

---

## 23. Lampiran

### A. Template `AGENTS.md` / `CLAUDE.md` / `GEMINI.md` (dihasilkan VibeKit per project)
```markdown
# Aturan Kerja dengan VibeKit

Project VibeKit: **{{project_title}}** · project_id: `{{project_id}}`

## Wajib
1. Pastikan file `.vibekit/project.json` berisi {"project_id":"{{project_id}}"}. Jika belum ada, buat.
2. SETIAP memulai/melanjutkan sesi: panggil tool `get_project_status` dengan project_id di atas, lalu ikuti LANGKAH_BERIKUTNYA.
3. Ikuti LANGKAH_BERIKUTNYA di setiap balasan tool VibeKit. Jangan melompati tahap.
4. Jangan membuat jawaban pertanyaan klarifikasi sendiri; tunggu user menjawab di web.
5. Saat implementasi: kerjakan satu task per kali dari `get_next_task`, verifikasi acceptance_criteria,
   lalu `complete_task` (atau `fail_task` dengan alasan). Lanjutkan sampai tidak ada task tersisa.
6. Jangan menyimpan token/API key di repo. Jangan mengubah file di luar lingkup task.
7. Tulis kode mengikuti tech stack di PRD (bagian tech_stack).
```

### B. Konfigurasi koneksi per harness (VERIFIKASI ke dokumentasi terbaru masing-masing)
- **Claude Code:** `claude mcp add --transport http vibekit https://<domain>/api/mcp --header "Authorization: Bearer <TOKEN>"`
- **Codex:** di `~/.codex/config.toml`: bagian `[mcp_servers.vibekit]` dengan `url` ke endpoint dan token lewat variabel env (cek nama field yang berlaku pada versi terpasang).
- **Antigravity / IDE lain:** tambahkan server MCP bertipe HTTP/Streamable HTTP dengan header Authorization (cek menu/berkas konfigurasi MCP di versi yang dipakai).
- **Jembatan (jika HTTP/header tidak didukung):** server stdio `npx -y mcp-remote https://<domain>/api/mcp --header "Authorization: Bearer <TOKEN>"` (verifikasi sintaks pada versi `mcp-remote` terbaru).

> Halaman `/app/connect` menampilkan panduan ini dengan token terisi. Jika ada perbedaan dengan dokumentasi resmi harness, **dokumentasi resmi menang**; perbarui halaman dan `docs/compat.md`.

### C. Contoh balasan tool (`save_questions` sukses)
```
STATUS: ok
RINGKASAN: 5 pertanyaan tersimpan untuk project "Kasir Sederhana".
DATA:
{"question_count":5,"answer_url":"https://<domain>/app/p/3f2a.../questions"}
LANGKAH_BERIKUTNYA:
1. Beri tahu user: buka tautan answer_url, jawab pertanyaan, tekan "Bikin Struktur".
2. Minta user kembali ke sini dan mengetik "lanjut". JANGAN lanjut sebelum itu.
3. Setelah user bilang lanjut, panggil get_answers dengan project_id yang sama.
```

### D. Contoh balasan error validasi
```
STATUS: error
KODE: VALIDATION_FAILED
MASALAH:
- features[2].phase: harus 1..4 (diterima: 5)
- features[4].sub_features: minimal 1 item
PERBAIKI: Koreksi dua field di atas lalu panggil ulang save_structure dengan seluruh daftar fitur.
CONTOH_BENAR:
{"project_id":"<uuid>","features":[{"key":"layar-kasir","title":"Layar Kasir","description":"...","phase":1,"priority":"high","sub_features":[{"key":"pilih-barang","title":"Pilih Barang","description":"..."}]}]}
```

### E. Seed template (contoh `scripts/seed-templates.ts`)
| slug | nama | stack | repo_url |
|---|---|---|---|
| `nextjs-fullstack` | Starter Next.js | Next.js, Node.js, PostgreSQL, Docker | (isi pemilik) |
| `expo-mobile` | Starter Mobile | Expo, Express, PostgreSQL | (isi pemilik) |
| `monorepo-express-tanstack` | Starter Monorepo | TanStack Start, Express, PostgreSQL | (isi pemilik) |

### F. Prompt pembuka untuk model pengembang (tempel di agent saat mulai membangun VibeKit)
```
Baca seluruh prd.md di repo ini. Kerjakan berurutan dari §18 (M0 dst), satu butir per commit.
Verifikasi API library ke dokumentasi terbaru sebelum dipakai. Setelah tiap butir jalankan
pnpm typecheck && pnpm lint && pnpm test. Catat keputusan di DECISIONS.md. Mulai dari M0.
```

---
*Akhir dokumen.*
