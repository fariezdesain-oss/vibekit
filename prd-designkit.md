# PRD Tambahan — DesignKit (prd-designkit.md)

> **Tambahan (addendum) untuk `prd.md` VibeKit.** Menambah produk kedua di dalam aplikasi yang sama: **DesignKit**, yaitu halaman terpisah (`/designkit/*`) yang dibuka lewat tombol dari VibeKit. Dari hasil PRD sebuah project, user memilih jenis desain (**Web** atau **Mobile**) dan **fondasi desain**, lalu **agent lewat MCP DesignKit** merancang halaman/layar sebagai HTML yang tampil di canvas. User mengomentari elemen, agent merevisi. Hasilnya menjadi konteks untuk task implementasi di VibeKit.
>
> Versi: 2.0 (sudah memuat semua keputusan final) · Status: siap dikerjakan · Bergantung pada: `prd.md` (sudah diimplementasikan)

---

## 0. Cara Memakai Dokumen Ini (WAJIB DIBACA MODEL PENGEMBANG)

VibeKit **sudah berjalan** (dibangun dari `prd.md`). Dokumen ini menambah **DesignKit** dan beberapa perubahan kecil di VibeKit. Karena itu:

1. **Baca dulu kode yang ada** (struktur folder, konvensi, skema Drizzle, format balasan MCP, helper auth/token, `core/`, `mcp/`) dan **ikuti konvensinya**. Jangan menulis ulang yang sudah ada.
2. **Perubahan harus aditif.** Jangan mengubah perilaku state machine project (`stage`) maupun tool MCP yang sudah ada, kecuali yang tercantum di §4.4 dan §13.
3. Semua aturan `prd.md` §0 dan §16 tetap berlaku (verifikasi API library ke dokumentasi, Zod satu sumber skema, transaksi, tes, commit kecil, `DECISIONS.md`).
4. Kerjakan berurutan sesuai §15. Satu butir = satu commit. Setelah tiap butir: `pnpm typecheck && pnpm lint && pnpm test`.
5. Jika ada ambiguitas, ambil default di §17 dan catat di `DECISIONS.md`.
6. Jangan menyalin desain, teks, atau aset produk lain. Fondasi desain di §8 orisinal.
7. **Tanpa domain/subdomain/publish.** Pratinjau hanya di dalam aplikasi; keluaran lewat export (§12).

### 0.1 Keputusan Final (jangan diubah tanpa catatan di `DECISIONS.md`)

1. **DesignKit = produk terpisah** dalam aplikasi yang sama: route group `/designkit/*`, header & navigasi sendiri, dibuka lewat **tombol dari halaman project VibeKit**, dengan tautan **← VibeKit** untuk kembali.
2. **Bersama:** akun, sesi login, database, tabel `events` (polling), rate limit, batas akun.
3. **MCP terpisah:** VibeKit tetap `POST /api/mcp` (tidak berubah); DesignKit baru `POST /api/designkit/mcp`. Di agent didaftarkan sebagai **dua server**: `vibekit` dan `designkit`.
4. **Token: satu token boleh punya banyak scope.** Kolom `api_tokens.scopes text[]` (default `{vibekit}` supaya token lama tetap jalan). Nilai scope: `vibekit`, `designkit`. Endpoint menolak token tanpa scope yang sesuai (HTTP 403).
5. **Hak data:** MCP DesignKit membaca PRD/struktur (read-only) dan menulis **hanya data desain**. MCP VibeKit menulis task dan **hanya membaca** data desain (`get_task_design`).
6. **Urutan kerja yang disarankan:** PRD → **DesignKit** → Task → Implementasi. Desain bersifat opsional.
7. **Task UI** (yang punya `design_page_key`) baru bisa diambil `get_next_task` setelah halaman desainnya **`approved`**; task non-UI tidak menunggu.
8. **Urutan task per fitur (potongan vertikal):** UI dengan data contoh → API → hubungkan UI ke API. Kontrak API ditulis di PRD (bagian architecture).
9. **Sinkron:** `DESIGN.md` (token) + HTML halaman = acuan tampilan. Jika desain berubah setelah task dikerjakan, task ditandai **"Desain berubah"**.
10. Tanpa domain/publish dan tanpa editor HTML manual oleh user.

---
## 1. Ringkasan

**Masalah:** setelah PRD jadi, pemula masih bingung menerjemahkannya menjadi tampilan. Agent yang langsung menulis kode sering menghasilkan UI generik dan tidak konsisten antar halaman.

**Solusi:** produk **DesignKit** (tahap opsional, direkomendasikan sebelum membuat task) yang:
1. mengambil konteks dari **hasil PRD + struktur fitur** project VibeKit,
2. membiarkan user memilih **jenis (Web/Mobile)** dan **fondasi desain**,
3. membiarkan **agent** merencanakan halaman dan membuat desainnya (HTML) lewat **MCP DesignKit**,
4. menampilkannya di **canvas**, tempat user mengomentari elemen,
5. menghasilkan **`DESIGN.md`** + halaman desain sebagai konteks implementasi di VibeKit.

**Prinsip (sama dengan VibeKit):**
- **Agent = otak.** Server tidak memanggil LLM. Model apa pun yang dipakai user (Claude, Codex/GPT, Gemini, dll.) bisa dipakai, selama harness-nya mendukung MCP.
- **Server = tangan + memori + pemandu + penjaga mutu.** Menyimpan data, membersihkan (sanitize) HTML, menjalankan **design lint**, mengembalikan `LANGKAH_BERIKUTNYA`.
- **User = pengarah.** Memilih jenis & fondasi, menyetujui rencana, mengomentari, menyetujui halaman.
- **Dua produk, satu ekosistem:** tampilan, fitur, dan MCP terpisah; akun, token, dan database bersama.

---
## 2. Tujuan & Non-Tujuan

**Tujuan**
- G1. Dari PRD ke desain halaman/layar tanpa user menulis brief desain sendiri.
- G2. User memilih Web atau Mobile dan fondasi; hasil konsisten dengan token fondasi.
- G3. Review visual dengan komentar per elemen, revisi oleh agent lewat loop MCP.
- G4. Desain menjadi konteks resmi untuk task implementasi UI.
- G5. Mutu dasar terjaga lewat **design lint** otomatis.

**Non-Tujuan (MVP)**
- Tidak ada publish/subdomain/domain kustom. Tidak ada editor visual drag-and-drop. Tidak ada kolaborasi multi-user di satu canvas.
- Tidak ada pembuatan gambar/foto AI; gambar memakai SVG inline atau placeholder.
- Tidak menghasilkan kode produksi (itu tugas task implementasi).

---

## 3. Alur Pengguna End-to-End (contoh: "kasir sederhana")

**A. Persiapan sekali**
1. User login → VibeKit `/app/connect` → buat token (scope `vibekit`) → daftarkan MCP **`vibekit`** di agent.

**B. Di VibeKit (sudah ada)**
2. Ide → pertanyaan → struktur → **PRD** lengkap (7 bagian), semuanya lewat agent + MCP `vibekit`. PRD (bagian *architecture*) memuat **kontrak API**.
3. Begitu PRD lengkap, halaman project menampilkan kartu **DesignKit** dengan tombol **Rancang desain di DesignKit**. `get_project_status` juga menyuruh agent menanyakan ke user: desain dulu (disarankan untuk project ber-UI) atau langsung task.

**C. Di DesignKit (baru)**
4. User menekan tombol → `/designkit/p/[id]`. Jika belum ada agent terhubung ke DesignKit, muncul banner → `/designkit/connect`: **tambahkan scope `designkit` ke token yang sudah ada** (atau buat token baru) → daftarkan MCP **`designkit`** di agent.
5. **Setup (user):** pilih **Web** atau **Mobile** → pilih **fondasi** → opsional ubah warna utama & kebulatan → **Mulai desain**. Dashboard menampilkan **prompt agent** (salin).
6. **Rencana (agent → user):** `get_design_context` → `save_design_plan`; user meninjau/mengedit → **Setujui rencana**.
7. **Halaman (agent):** loop `get_next_design_work` → `save_design_page`; frame muncul satu per satu di canvas.
8. **Review (user):** klik elemen → komentar (`open`).
9. **Revisi (agent):** `get_next_design_work` (tipe `revise`) → `save_design_page` → `resolve_design_comment`.
10. User **menyetujui** tiap halaman → **Selesaikan desain**. `DESIGN.md` final tersedia.

**D. Kembali ke VibeKit**
11. User menekan **← VibeKit**. Agent (MCP `vibekit`): `get_project_status` → `get_task_design` → `create_tasks` dengan pola **potongan per fitur** dan `design_page_key` (§13.4).
12. **Implementasi:** loop `get_next_task`. Task non-UI jalan lebih dulu; task UI muncul setelah halaman desainnya `approved` dan membawa `context.design` (HTML + `DESIGN.md` + token).
13. **Jika desain direvisi** setelah task dikerjakan: task terkait ditandai **"Desain berubah"** → agent/user membuat task pembaruan UI.

---
## 4. Integrasi dengan Sistem yang Sudah Ada

### 4.1 Pemisahan VibeKit ↔ DesignKit
| Aspek | VibeKit (ada) | DesignKit (baru) |
|---|---|---|
| Route dashboard | `/app/*` | `/designkit/*` (`/designkit`, `/designkit/p/[id]`, `/designkit/connect`) |
| Endpoint MCP | `POST /api/mcp` | `POST /api/designkit/mcp` |
| Scope token | `vibekit` | `designkit` |
| Nama server di agent | `vibekit` | `designkit` |
| Halaman koneksi | `/app/connect` | `/designkit/connect` |
| API dashboard | `/api/app/*` | `/api/designkit/*` |
| Kode | `src/mcp/*` (yang ada) | `src/mcp/designkit/*`, `src/design/*`, `src/components/design/*` |

### 4.2 Batas hak akses
- **MCP DesignKit:** boleh membaca PRD & struktur project (read-only) dan membaca/menulis data desain (`design_*`). **Tidak boleh** mengubah PRD, struktur, atau task.
- **MCP VibeKit:** mengubah PRD/struktur/task seperti biasa; terhadap desain **hanya membaca** lewat `get_task_design`, dan hanya menulis kolom tautan desain pada task (`link_tasks_to_design`, `create_tasks`).
- Dengan begitu agent yang **hanya** terpasang `vibekit` tetap bisa mengimplementasikan UI sesuai desain; `designkit` hanya perlu saat membuat/merevisi desain.

### 4.3 Yang dipakai bersama
Autentikasi sesi & helper token, koneksi database, `events` + polling, format balasan MCP (`STATUS/RINGKASAN/DATA/LANGKAH_BERIKUTNYA` & format error), rate limit, batas akun. Pindahkan ke modul bersama bila perlu (mis. `src/mcp/shared/*`) **tanpa mengubah perilaku**.

### 4.4 Perubahan pada VibeKit (aditif; hanya ini)
a. **Kartu & tombol DesignKit** di halaman project (D-F13).
b. **Stepper tetap** `Ide → Pertanyaan → Struktur → PRD → Task`; DesignKit ditampilkan sebagai chip "opsional" antara PRD dan Task (tidak mengubah `stage`).
c. **`get_project_status`:** tambah field `design`, `tasks_waiting_design`, `tasks_design_changed`, dan petunjuk LANGKAH_BERIKUTNYA (§13.5).
d. **`create_tasks`:** field opsional `design_page_key`; teks instruksi pembuatan task diganti (§13.4).
e. **`get_next_task`:** gerbang task UI, `context.design`, alasan baru `waiting_design` (§13.2).
f. **Tool baru VibeKit (read/link):** `get_task_design`, `link_tasks_to_design` (§13.2).
g. **Database:** `api_tokens.scopes`, `api_tokens.last_used_by_scope`, `tasks.design_page_key`, `tasks.design_version`, `tasks.design_stale` (§12).
h. **Halaman token:** pemilih scope + ubah scope token yang sudah ada.
i. **Kartu task:** lencana halaman desain & penanda "Desain berubah".
j. **Generator file aturan agent** (`AGENTS.md`/`CLAUDE.md`/`GEMINI.md`): tambah blok desain (§13.7).

---
## 5. Tech Stack Tambahan

| Kebutuhan | Pilihan |
|---|---|
| Canvas pan/zoom | `react-zoom-pan-pinch` (atau transformasi CSS buatan sendiri) |
| Parsing & sanitasi HTML server | `parse5` + walker allowlist buatan sendiri (atau pustaka tervetting); **wajib** diuji dengan vektor XSS |
| Parsing CSS untuk lint | `css-tree` (atau setara) |
| Export ZIP | `fflate` atau `jszip` |
| Font pratinjau | Google Fonts via `<link>` di dalam frame (izinkan `fonts.googleapis.com` & `fonts.gstatic.com` di CSP frame) |

Semua verifikasi versi/API ke dokumentasi terbaru, catat di `DECISIONS.md`. Lainnya (Next.js, Drizzle, Zod, TanStack Query, MCP SDK) memakai yang sudah ada.

---

## 6. Status & State Machine Desain

### 6.1 `design_projects.status`
`(belum ada)` → `planning` → `plan_ready` → `building` → `done`

| Dari | Ke | Pemicu |
|---|---|---|
| (belum ada) | `planning` | user menekan **Mulai desain** (memilih platform + fondasi) |
| `planning` | `plan_ready` | agent `save_design_plan` sukses |
| `plan_ready` | `planning` | user menolak/meminta rencana ulang (tombol **Minta rencana ulang**) |
| `plan_ready` | `building` | user menekan **Setujui rencana** |
| `building` | `done` | user menekan **Selesaikan desain** (butuh semua halaman minimal `drafted`) |
| `done` | `building` | user membuka kembali (**Lanjutkan revisi**) |

Tool dipanggil di status yang salah → `FORBIDDEN_STAGE` dengan petunjuk status yang benar.

### 6.2 `design_pages.status`
`planned` → `drafted` → (`revising` ↔ `drafted`) → `approved`
- `drafted`: agent menyimpan HTML. · `revising`: ada komentar `open`. · `approved`: user menyetujui halaman. Revisi/komentar baru pada halaman `approved` mengembalikannya ke `revising`.

---

## 7. Fitur & Kriteria Penerimaan

### D-F1. Setup Desain (pilih jenis & fondasi) — di DesignKit
- Halaman `/designkit/p/[id]` (project harus ber-PRD lengkap; jika belum: tampilan "PRD belum lengkap" + tombol **← Kembali ke VibeKit**). Langkah 1 pilih **Web / Mobile** (kartu besar); langkah 2 pilih **fondasi** (grid kartu: nama, deskripsi, pratinjau mini warna/tipografi); langkah 3 opsional **warna utama** (hex) dan **kebulatan** (Tajam/Sedang/Bulat); tombol **Mulai desain**.
- Halaman `/designkit`: daftar project milik user yang PRD-nya lengkap + status desainnya.
- **AC:** setelah mulai, `design_projects` terbuat (status `planning`) dan banner "Menunggu agent" menampilkan prompt salin; platform & fondasi bisa diubah selama belum ada halaman `drafted` (setelah itu dikunci; ubah = hapus desain dan mulai ulang dengan konfirmasi).

### D-F2. Konteks Desain untuk Agent
- Tool `get_design_context` mengembalikan: bagian PRD (`overview`, `requirements`, `core_features`, `user_flow`, `tech_stack`), struktur fitur, aturan platform, token fondasi + nama variabel CSS, **kontrak HTML** (§10), dan `DESIGN.md` dasar.
- **AC:** isi konteks selalu versi terbaru (termasuk edit manual user pada PRD/struktur di VibeKit).

### D-F3. Rencana Halaman
- Agent mengirim rencana (§9 `save_design_plan`). Dashboard menampilkan daftar halaman (bisa diurutkan ulang): judul, tujuan, rute, fitur terkait, bagian, state. User bisa edit/hapus/tambah halaman, lalu **Setujui rencana**.
- **AC:** validasi: 3–12 halaman (Web) / 3–10 layar (Mobile); `key` unik kebab-case; setiap `feature_key` ada di struktur; **semua fitur fase 1 tercakup minimal satu halaman**; rencana hanya bisa disimpan saat status `planning` (atau `plan_ready` untuk menimpa).

### D-F4. Pembuatan Halaman oleh Agent
- Loop `get_next_design_work` → `save_design_page`. HTML disanitasi, di-lint, disimpan sebagai versi baru (riwayat versi tersimpan).
- **AC:** halaman muncul di canvas ≤ 5 detik setelah `save_design_page`; peringatan lint tampil sebagai lencana pada frame; HTML berbahaya tidak pernah dirender/diekspor apa adanya (§11).

### D-F5. Canvas
- Area tak hingga dengan pan (seret latar / spasi+seret) dan zoom (roda/pinch/tombol +/−/fit). Frame ditata grid sesuai urutan rencana; label halaman di atas tiap frame.
- **Web:** pilihan perangkat per tampilan global: Desktop 1440×900, Tablet 768×1024, Ponsel 390×844 (HTML yang sama, responsif).
- **Mobile:** frame perangkat 390×844 (toggle 360×800), dengan status bar tiruan dan area aman.
- Klik frame → mode fokus (frame membesar, panel info: status, versi, lint, tindakan Setujui/Minta revisi).
- **AC:** pan/zoom lancar di ponsel (gestur sentuh); tidak ada scroll horizontal pada halaman dashboard; frame tidak bergetar saat ukuran diganti.

### D-F6. Komentar Elemen (Review)
- Tombol **Komentar** mengaktifkan mode pilih: hover menyorot elemen, klik membuka popover tulis komentar. Komentar menyimpan: `vk_id` elemen, tag, cuplikan teks (≤ 80 karakter), posisi (rect relatif), versi halaman saat dibuat.
- Pin komentar tampil di frame; sidebar menampilkan daftar komentar (filter: Terbuka / Selesai), bisa dibuka kembali, dihapus oleh pembuatnya.
- **AC:** klik elemen menghasilkan `vk_id` yang benar; komentar tetap tersimpan walau halaman direvisi (ditandai "dari versi N"); `get_next_design_work` menyertakan semua komentar `open` halaman tersebut.

### D-F7. Persetujuan & Selesai
- Per halaman: **Setujui** / **Minta revisi**. **Selesaikan desain** aktif jika semua halaman ≥ `drafted` dan tidak ada komentar `open`.
- **AC:** status halaman & project berubah sesuai §6; event tercatat.

### D-F8. DESIGN.md
- Dihasilkan server: (1) token fondasi (+ override user), (2) aturan visual & komponen, (3) aturan platform, (4) daftar halaman & rute, (5) **catatan agent** (`save_design_notes`).
- Bisa dilihat/diunduh di tab **DESIGN.md**; terbarui otomatis saat rencana/catatan berubah.
- **AC:** isi token di `DESIGN.md` identik dengan token yang dipakai render frame.

### D-F9. Export
- Unduh **ZIP** (HTML mandiri tiap halaman dengan token ter-inline + `DESIGN.md` + `manifest.json`) dan unduh satu halaman `.html`.
- **AC:** berkas hasil export dapat dibuka offline dan tampil sama dengan canvas (kecuali font eksternal yang butuh internet).

### D-F10. Handoff ke Task
- Lihat D-F14 dan §13. **AC:** `get_next_task` untuk task ber-`design_page_key` menyertakan konteks desain.

### D-F11. Aktivitas & Live Update
- Semua perubahan desain menulis `events` (tipe awalan `design.*`); dashboard (VibeKit maupun DesignKit) polling seperti fitur lain.
- **AC:** perubahan dari agent tampil ≤ 5 detik tanpa reload.

### D-F12. Koneksi & Token DesignKit
- Halaman `/designkit/connect`: (1) buat token baru dengan pilihan scope (default: **`designkit` + `vibekit`** dicentang, dengan catatan "satu token bisa dipakai di dua server MCP") atau **tambahkan scope `designkit` ke token yang sudah ada** (nilai token tidak berubah, jadi user cukup menambah entri MCP baru dengan token lama); (2) panduan konfigurasi per harness untuk server `designkit` (URL `/api/designkit/mcp`); (3) tombol salin **prompt agent**; (4) unduh blok aturan agent (§13.7).
- Di halaman token VibeKit ada pemilih scope yang sama.
- Banner "Belum ada agent terhubung ke DesignKit" tampil jika tidak ada token user dengan `last_used_by_scope.designkit` terisi.
- **AC:** token tanpa scope yang sesuai ditolak 403 di kedua endpoint; token dengan dua scope bekerja di dua endpoint; mengubah scope berlaku seketika; token lama (hanya `vibekit`) tetap bekerja di `/api/mcp`.

### D-F13. Tombol & Kartu DesignKit di VibeKit
- Di halaman project VibeKit tampil kartu **DesignKit**: status (Belum dimulai / Merencanakan / Menunggu persetujuan rencana / Membuat halaman / Selesai), progres halaman disetujui (n/total), dan tombol **Rancang desain di DesignKit** (atau **Buka DesignKit** jika sudah dimulai). Tombol nonaktif (tooltip "Selesaikan PRD dulu") jika PRD belum lengkap.
- Di DesignKit selalu ada tautan **← VibeKit** ke project yang sama; sesi login dipakai bersama (satu origin).
- Di tab Task VibeKit: banner informatif (tidak memblokir) bila desain belum selesai.
- **AC:** tombol membuka `/designkit/p/[id]` project yang benar; status kartu mengikuti `events` ≤ 5 detik.

### D-F14. Sinkronisasi Task–Desain
- Task UI ber-`design_page_key` digerbang sampai halaman `approved`; `get_next_task` membawa konteks desain; `link_tasks_to_design` menautkan task yang sudah ada; penanda **"Desain berubah"** saat halaman direvisi setelah task dikerjakan (§13).
- **AC:** lihat §13 dan tes di §16.4.

---
## 8. Fondasi Desain (Katalog)

**Fondasi** = paket token visual + aturan ringkas. Disimpan di tabel `design_foundations` (di-seed dari `src/design/foundations/*.ts`). Semua orisinal; boleh ditambah pemilik.

### 8.1 Skema token
```ts
type Tokens = {
  mode: "light" | "dark",
  color: { bg, surface, surfaceAlt, text, muted, border, primary, primaryContrast, accent, success, warning, danger },
  font:  { display, body, mono },          // nama font + fallback stack
  radius:{ sm, md, lg },                    // px
  space: [4, 8, 12, 16, 24, 32, 48, 64],    // skala jarak
  shadow:{ s1, s2 },                        // string CSS box-shadow
  text:  { xs:12, sm:14, md:16, lg:20, xl:24, "2xl":32, "3xl":44 } // px
}
```
Nama variabel CSS (disuntik server di `:root`, **satu-satunya** sumber warna/ukuran untuk agent):
`--vk-color-bg`, `--vk-color-surface`, `--vk-color-surface-alt`, `--vk-color-text`, `--vk-color-muted`, `--vk-color-border`, `--vk-color-primary`, `--vk-color-primary-contrast`, `--vk-color-accent`, `--vk-color-success`, `--vk-color-warning`, `--vk-color-danger`, `--vk-font-display`, `--vk-font-body`, `--vk-font-mono`, `--vk-radius-sm|md|lg`, `--vk-space-1..8`, `--vk-shadow-1|2`, `--vk-text-xs|sm|md|lg|xl|2xl|3xl`. Khusus platform Mobile juga `--vk-safe-top` (47px) dan `--vk-safe-bottom` (34px).

### 8.2 Seed awal (6 fondasi)
| slug | Nama | Mode | bg / surface | text / muted | border | primary (kontras) | accent | Font display / body | Radius sm-md-lg |
|---|---|---|---|---|---|---|---|---|---|
| `netral-bersih` | Netral Bersih | light | #FFFFFF / #F7F7F8 | #111827 / #6B7280 | #E5E7EB | #2563EB (#FFFFFF) | #0EA5E9 | Inter / Inter | 8-12-16 |
| `hangat-kedai` | Hangat Kedai | light | #FBF6EF / #FFFFFF | #2B1D14 / #7A6556 | #E8DCCB | #8B4A2B (#FFFFFF) | #D9A441 | DM Serif Display / Inter | 10-14-20 |
| `gelap-teknologi` | Gelap Teknologi | dark | #0B1020 / #131A2E | #E6EAF5 / #8B95B3 | #232C47 | #22D3A6 (#04130F) | #818CF8 | Inter / Inter (mono: JetBrains Mono) | 8-12-16 |
| `segar-hijau` | Segar Hijau | light | #F6FBF7 / #FFFFFF | #10261A / #52705D | #D7E9DC | #15803D (#FFFFFF) | #F59E0B | Plus Jakarta Sans / Plus Jakarta Sans | 12-16-24 |
| `editorial-tegas` | Editorial Tegas | light | #FAFAF7 / #FFFFFF | #161616 / #5E5E5E | #DEDED8 | #C2410C (#FFFFFF) | #1D4ED8 | Playfair Display / Source Sans 3 | 2-4-8 |
| `biru-laut` | Biru Laut | light | #F3F8FC / #FFFFFF | #0C2233 / #4F6B80 | #D3E3EF | #0369A1 (#FFFFFF) | #14B8A6 | Manrope / Manrope | 14-18-28 |

Nilai lain (`surfaceAlt`, `success/warning/danger`, `shadow`, `space`, `text`) diisi implementer secara konsisten: light → success `#15803D`, warning `#B45309`, danger `#B91C1C`; dark → `#22C55E`, `#F59E0B`, `#F87171`. `space` dan `text` memakai nilai default §8.1. Pastikan setiap pasangan teks/latar utama memenuhi kontras ≥ 4.5:1 (ada tes otomatis).

Tiap fondasi juga punya **`rules_md`** (3–8 butir aturan gaya, mis. "Hindari gradien dekoratif", "Satu tombol utama per layar", "Gunakan huruf kapital hanya untuk label kecil") yang masuk ke `DESIGN.md`.

### 8.3 Penyesuaian user (override)
Hanya dua: **warna utama** (hex valid; server memilih warna kontras teks otomatis agar ≥ 4.5:1, jika tidak memungkinkan tolak dengan pesan jelas) dan **kebulatan** (Tajam ×0.5, Sedang ×1, Bulat ×1.5 terhadap radius fondasi). Disimpan di `design_projects.tokens_override`.

---

## 9. Spesifikasi MCP (tool desain)

Mengikuti **semua aturan umum `prd.md` §9.1** (auth Bearer, validasi Zod, otorisasi pemilik project, format balasan sukses/error, batas ukuran, idempoten). Kode error tambahan: `DESIGN_NOT_READY` (PRD belum lengkap / desain belum dimulai user). **Server MCP DesignKit terpisah dari VibeKit:** endpoint `POST /api/designkit/mcp` (scope token `designkit`; token tanpa scope → HTTP 403), kode di `src/mcp/designkit/*`, berbagi helper format/auth/rate limit dengan VibeKit. Nama tool di bawah sengaja memuat kata `design` agar tidak bentrok dengan tool VibeKit pada harness yang menggabungkan nama tool dari beberapa server.

#### `get_design_status`
- Input `{ project_id }`
- Output: `{ status: "not_started"|"planning"|"plan_ready"|"building"|"done", platform, foundation, plan_approved, pages: [{key,title,status,open_comments}], counts: {planned,drafted,revising,approved} }`
- LANGKAH_BERIKUTNYA menurut status:

| status | Langkah untuk agent |
|---|---|
| PRD belum lengkap | minta user menyelesaikan PRD di VibeKit; berhenti |
| `not_started` | minta user memilih Web/Mobile & fondasi di halaman DesignKit (`/designkit/p/<project_id>`), lalu berhenti sampai user bilang sudah |
| `planning` | `get_design_context` lalu `save_design_plan` (§10.1) |
| `plan_ready` | beri tahu user untuk meninjau & menyetujui rencana di web; jangan membuat halaman dulu |
| `building` | `get_next_design_work` (§10.2–10.3) |
| `done` | desain selesai; minta user kembali ke agent VibeKit untuk membuat task dengan `design_page_key` (§13) |

#### `get_design_context`
- Input `{ project_id }` · Hanya saat status ≥ `planning`.
- Output: `{ platform, foundation: {slug,name,tokens,css_variables,rules_md}, prd: {overview,requirements,core_features,user_flow,tech_stack}, structure: {features}, platform_rules: string[], html_contract: string, design_md_base: string }`

#### `save_design_plan`
- Input:
```ts
{
  project_id: uuid,
  pages: Array<{
    key: string,                         // kebab-case unik, mis. "layar-kasir"
    title: string(2..60),
    purpose: string(10..300),
    route: string(1..80),                // diawali "/", mis. "/kasir"
    feature_keys: string[](1..6),        // harus ada di struktur fitur
    sections: string(2..80)[](2..10),    // urutan bagian di halaman, mis. "Header", "Daftar barang"
    states: ("empty"|"loading"|"error"|"success")[](0..4),
    notes?: string(≤300)
  }>(3..12)                              // Mobile: maksimal 10
}
```
- Validasi: key unik; semua `feature_key` valid; **semua fitur fase 1 tercakup**.
- Aksi: ganti rencana (halaman baru status `planned`); status → `plan_ready`. Jika sudah ada halaman `drafted`, tolak (`CONFLICT`).
- LANGKAH_BERIKUTNYA: beri tahu user meninjau & menyetujui rencana di web; jangan lanjut sebelum disetujui.

#### `get_next_design_work`
- Input `{ project_id }` · Hanya saat `building`.
- Pemilihan (atomik, `FOR UPDATE SKIP LOCKED`, klaim basi > 1 jam): (1) halaman dengan komentar `open` (komentar tertua dulu) → `revise`; (2) halaman `planned` menurut `position` → `draft`.
- Output: `{ work: null | { type: "draft", page: PlanPage } | { type: "revise", page: PlanPage & { html, version }, comments: [{ id, element: { vk_id, tag, text }, text, from_version }] }, reason?: "waiting_review" | "design_done" }`
- Jika `work=null`: LANGKAH_BERIKUTNYA = menunggu user mereview/menyetujui; jangan mengarang pekerjaan.

#### `save_design_page`
- Input `{ project_id, page_key, html: string(100..204800), summary: string(5..500) }`
- Aksi: sanitasi → injeksi `data-vk-id` → **design lint** → simpan sebagai versi baru (riwayat maks. 20 versi) → status halaman `drafted` (jika sebelumnya `revising`, tetap `revising` sampai semua komentar `resolved`).
- Output: `{ page_key, version, lint: { errors: [], warnings: [{ rule, message, count, hint }] }, sanitized: [{ removed, count }] }`
- LANGKAH_BERIKUTNYA: jika ada warning → perbaiki dan panggil ulang (maks. 2 putaran, lalu lanjut meski ada warning ringan); jika tipe `revise` → `resolve_design_comment` untuk setiap komentar yang dikerjakan; lalu `get_next_design_work`.

#### `get_design_page`
- Input `{ project_id, page_key, version?: number }` · Output `{ page, html, version, lint }` (versi terbaru jika `version` kosong).

#### `list_design_comments`
- Input `{ project_id, page_key?, status?: "open"|"resolved" }` · Output daftar komentar (maks. 100).

#### `resolve_design_comment`
- Input `{ project_id, comment_id: uuid, note: string(3..300) }` · Menandai `resolved` + catatan. Jika semua komentar halaman `resolved` → status halaman `drafted`.

#### `save_design_notes`
- Input `{ project_id, notes_markdown: string(20..20000) }` · Disimpan sebagai bagian "Catatan agent" di `DESIGN.md` (daftar komponen berulang, penamaan, keputusan layout). Idempoten (menimpa).

### 9.1 Resources
`vibekit://project/{id}/design-md` · `vibekit://project/{id}/design/pages/{page_key}` (HTML terbaru).

---

## 10. Instruksi Baku, Kontrak HTML, & Aturan Platform

### 10.1 Setelah `get_design_context` — merencanakan halaman
```
1. Baca PRD (user_flow, core_features) dan struktur fitur. Tentukan halaman/layar yang membentuk alur utama pengguna.
2. Satu halaman = satu tujuan jelas. Semua fitur fase 1 harus tercakup. Urutkan sesuai alur pengguna.
3. Untuk tiap halaman isi: key, title, purpose, route, feature_keys, sections (urutan bagian dari atas ke bawah),
   states yang relevan (empty/loading/error/success), notes bila perlu.
4. Web: 4-10 halaman umumnya cukup. Mobile: 4-8 layar; tentukan layar tab utama (maks. 5) dan layar detail.
5. Panggil save_design_plan. Jangan membuat halaman sebelum user menyetujui rencana.
```

### 10.2 Instruksi `draft`
```
Buat HTML untuk halaman ini mengikuti KONTRAK HTML di context.html_contract dan DESIGN.md.
- Wujudkan semua `sections` dalam urutan rencana. Pakai teks Indonesia nyata sesuai PRD dan data contoh realistis.
- Warna/ukuran/font/jarak HANYA dari variabel --vk-*. Jangan membuat warna sendiri.
- Tandai tiap state yang direncanakan dengan atribut data-state="empty|loading|error|success".
- Setelah save_design_page, perbaiki peringatan lint lalu simpan ulang bila perlu. Lanjut get_next_design_work.
```

### 10.3 Instruksi `revise`
```
Baca komentar user (elemen + teks). Ubah HANYA yang diminta; pertahankan bagian lain.
Simpan versi baru lewat save_design_page, lalu resolve_design_comment untuk tiap komentar yang sudah dikerjakan
(catatan singkat: apa yang diubah). Jika komentar ambigu, kerjakan tafsiran paling masuk akal dan tulis asumsinya di catatan.
```

### 10.4 Kontrak HTML (dikirim di `html_contract`)
1. Kirim **fragmen `<body>`** (boleh disertai satu atau beberapa blok `<style>`). Tidak perlu `<html>/<head>`; jika dikirim, server mengambil `<style>` dan isi `<body>`.
2. **Dilarang:** `<script>`, atribut `on*`, `javascript:`, `<iframe>/<object>/<embed>/<base>/<meta>`, `<form action>`, `@import`, `url()` ke sumber eksternal, `<link>` apa pun, `<img src>` eksternal. Pelanggaran dihapus server dan dilaporkan.
3. **Gambar & ikon:** SVG inline atau `data:` URI; foto diganti blok placeholder bergaya (gradien token/pola sederhana) berlabel.
4. **Warna/ukuran:** hanya `var(--vk-*)`. Jarak kelipatan 4px. Radius dari `--vk-radius-*`.
5. **Semantik & aksesibilitas:** satu `<h1>` per halaman, heading berurutan, `<nav>`, `<main>`, `<button>` untuk aksi, `alt` pada gambar, `<label>`/`aria-label` pada input, kontras ≥ 4.5:1.
6. **State:** blok kosong/memuat/galat memakai `data-state`.
7. **Tautan antarhalaman:** `<a href="#" data-link="page_key">` (tidak aktif di canvas).
8. **Konten:** Bahasa Indonesia (atau bahasa project), tanpa "lorem ipsum", angka/mata uang realistis (mis. `Rp 24.500`).
9. **Platform Web:** tata letak responsif (≥ 360px sampai 1440px), lebar konten maks. ~1200px, navigasi atas/samping, boleh memakai `:hover`/`:focus-visible`.
10. **Platform Mobile:** bungkus layar dalam `<div class="vk-screen">`; beri padding atas `var(--vk-safe-top)` dan bawah `var(--vk-safe-bottom)`; navigasi bawah maks. 5 item (`<nav class="vk-bottom-nav">`); area sentuh ≥ 44px; satu kolom; tanpa mengandalkan hover.

### 10.5 Aturan platform (`platform_rules`)
| Aspek | Web | Mobile |
|---|---|---|
| Frame | Desktop 1440×900 · Tablet 768×1024 · Ponsel 390×844 | 390×844 (toggle 360×800) + status bar tiruan |
| Navigasi | atas/samping, breadcrumb bila perlu | tab bawah ≤ 5, header ringkas, tombol kembali |
| Interaksi | hover, fokus keyboard | sentuh, tanpa hover |
| Tata letak | grid 12 kolom / flex, responsif | satu kolom, aksi utama di jangkauan jempol |
| Ukuran teks minimum | 14px isi, 12px label | 14px isi, 12px label |

---

## 11. Keamanan, Sanitasi, & Design Lint

### 11.1 Ancaman utama
HTML/CSS dari agent **tidak tepercaya** (bisa terkena prompt injection atau berisi skrip). Wajib berlapis:
1. **Sanitasi server (allowlist)** saat `save_design_page`: tag & atribut yang diizinkan saja (struktur, teks, form kontrol tanpa `action`, `svg` aman, `style`, `class`, `id`, `aria-*`, `data-*`, `alt`, `href` hanya `#`). Hapus semua yang di §10.4 poin 2. CSS diparse: tolak `@import`, `expression()`, `behavior`, `url()` non-`data:`.
2. **Iframe ter-sandbox:** `<iframe sandbox="allow-scripts" srcdoc=...>` **tanpa** `allow-same-origin`, sehingga kode di dalamnya tidak punya akses ke aplikasi/cookie. `allow-scripts` hanya untuk skrip inspector milik aplikasi (dikunci dengan **nonce**).
3. **CSP di dalam frame** (meta): `default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data:; script-src 'nonce-<acak per render>'`.
4. **`postMessage`:** aplikasi induk hanya menerima pesan dari `iframe.contentWindow` yang dikenal (cek `event.source`), memvalidasi skema pesan (Zod), dan menganggap isinya data.
5. **Export:** hanya HTML yang sudah disanitasi.
6. Batas: HTML ≤ 200 KB, komentar ≤ 500 karakter, ≤ 50 komentar `open` per halaman, ≤ 20 versi per halaman, ≤ 12 halaman per project, rate limit MCP yang sama.
7. Otorisasi: seluruh data desain dibatasi pemilik project (uji lintas user).

### 11.2 Design Lint (dijalankan saat `save_design_page`)
Lint **tidak memblokir** penyimpanan (kecuali kesalahan fatal), tetapi hasilnya dikembalikan ke agent dan ditampilkan sebagai lencana di dashboard.

| ID | Pemeriksaan | Tingkat |
|---|---|---|
| L01 | Ukuran > 200 KB atau isi kosong (< 50 karakter teks terlihat) | **error (tolak)** |
| L10 | Tepat satu `<h1>`; tidak melompati level heading | warn |
| L11 | Teks placeholder ("lorem ipsum", "judul di sini") | warn |
| L12 | Warna literal (hex/rgb) di luar token, > 3 kali | warn |
| L13 | `padding/margin/gap` px bukan kelipatan 4 (selain 1–2px border), > 5 kali | warn |
| L14 | `font-size` < 12px | warn |
| L15 | State pada rencana tidak ditemukan sebagai `[data-state]` | warn |
| L16 | `img` tanpa `alt`; `input` tanpa label/`aria-label`; `button` tanpa teks/`aria-label` | warn |
| L17 | Mobile: navigasi bawah > 5 item; tombol/tautan dengan tinggi eksplisit < 44px | warn |
| L19 | Kontras < 4.5:1 pada pasangan `color`/`background` yang bisa dihitung (hex/token) | warn |
| L21 | Sumber eksternal yang dihapus sanitizer | info |

Balasan lint berupa daftar ringkas (maks. 20 baris) dengan `hint` perbaikan konkret.

---

## 12. Data, API Dashboard, & Export

### 12.1 Tabel baru (Drizzle; migrasi aditif)
| Tabel | Kolom penting |
|---|---|
| `design_foundations` | `slug` unique, `name`, `description`, `platform` ('both'), `tokens` jsonb, `rules_md`, `sort_order`, `active` |
| `design_projects` | `project_id` fk cascade **unique**, `platform` ('web'\|'mobile'), `foundation_slug` fk, `tokens_override` jsonb null, `status` enum (planning, plan_ready, building, done), `plan_approved_at` null, `design_notes` text null, `updated_at` |
| `design_pages` | `project_id` fk cascade, `key`, `title`, `purpose`, `route`, `feature_keys` jsonb, `sections` jsonb, `states` jsonb, `notes` null, `position` int, `status` enum (planned, drafted, revising, approved), `html` text null (terbaru, sudah disanitasi), `version` int default 0, `lint` jsonb null, `claimed_at` null, `updated_at`; unique `(project_id, key)` |
| `design_page_versions` | `page_id` fk cascade, `version` int, `html`, `summary`, `lint` jsonb, `created_at`; unique `(page_id, version)` |
| `design_comments` | `page_id` fk cascade, `vk_id` text, `tag` text, `text_snippet` text, `rect` jsonb, `from_version` int, `text` text(≤500), `status` ('open'\|'resolved'), `resolution_note` null, `resolved_at` null, `created_at` |
| `api_tokens` (ubah) | tambah `scopes text[] not null default '{vibekit}'` dan `last_used_by_scope jsonb default '{}'` |
| `tasks` (ubah) | tambah `design_page_key` text null, `design_version` int null, `design_stale` bool default false |

Aturan: query selalu dibatasi pemilik project; penulisan multi-tabel dalam transaksi + baris `events` (tipe `design.page_saved`, `design.comment_added`, `design.comment_resolved`, `design.plan_saved`, `design.plan_approved`, `design.status_changed`, dst.).

### 12.2 API dashboard (sesi login)
| Method & path | Fungsi |
|---|---|
| `GET /api/designkit/foundations` | katalog fondasi aktif |
| `POST /api/designkit/projects/:id` | mulai desain `{platform, foundation_slug, tokens_override?}` (butuh PRD lengkap) |
| `GET/DELETE /api/designkit/projects/:id` | detail (+halaman, status) · hapus desain |
| `PATCH /api/designkit/projects/:id` | ubah platform/fondasi/override (selama belum ada halaman `drafted`) |
| `PUT /api/designkit/projects/:id/plan` | edit rencana manual (tambah/hapus/urut halaman) |
| `POST /api/designkit/projects/:id/plan/approve` · `/plan/reject` | setujui · minta rencana ulang |
| `GET /api/designkit/projects/:id/pages/:key[?version=]` | halaman + versi |
| `POST /api/designkit/projects/:id/pages/:key/approve` · `/request-revision` | persetujuan halaman |
| `GET/POST /api/designkit/projects/:id/pages/:key/comments` | daftar · tambah komentar |
| `PATCH/DELETE /api/designkit/projects/:id/comments/:cid` | buka kembali/selesaikan manual · hapus |
| `POST /api/designkit/projects/:id/complete` · `/reopen` | selesaikan · buka kembali |
| `GET /api/designkit/projects/:id/design.md` | unduh DESIGN.md |
| `GET /api/designkit/projects/:id/export.zip` · `/export/:key.html` | export |
Tambahan VibeKit: `PATCH /api/app/tokens/:id` (ubah scope), `PATCH /api/app/projects/:id/tasks/:key` mendukung `design_stale=false` (aksi Abaikan). Semua input Zod; error `{ error: { code, message } }`. Polling memakai `GET /api/app/projects/:id/events?after=` yang sudah ada.

### 12.3 Isi export ZIP
`/pages/<key>.html` (mandiri: token ter-inline, font via `<link>` Google Fonts, tanpa skrip), `/DESIGN.md`, `/manifest.json` (platform, fondasi, daftar halaman, versi, tanggal).

---

## 13. Sinkronisasi Desain ↔ Task (perubahan pada VibeKit)

### 13.1 Prinsip
Tampilan akhir disamakan dengan desain lewat **satu sumber kebenaran**: token (`DESIGN.md`) + struktur/teks/urutan bagian dari HTML halaman. Mekanismenya: (1) task UI **menunjuk** halaman desain; (2) agent menerima HTML + `DESIGN.md` + CSS token saat mengambil task; (3) task pertama menerjemahkan token ke tema proyek; (4) task UI baru dibuka setelah desain disetujui; (5) perubahan desain setelah itu memunculkan penanda.

### 13.2 Spesifikasi perubahan (semua di MCP VibeKit `/api/mcp`, scope `vibekit`)

**`create_tasks` — tambahan**
- Field opsional pada tiap task: `design_page_key?: string`. Validasi: jika diisi, halaman harus ada di `design_pages` project (jika tidak → `VALIDATION_FAILED`). Saat disimpan, isi `tasks.design_version` = versi halaman terbaru.

**`get_next_task` — tambahan**
- **Gerbang:** lewati task `todo` yang `design_page_key`-nya ada dan halaman desainnya berstatus bukan `approved`. Jika halaman sudah tidak ada (dihapus), task diperlakukan tanpa gerbang dan LANGKAH_BERIKUTNYA memberi peringatan.
- Jika semua task `todo` yang tersisa tergerbang → `{ task: null, reason: "waiting_design", waiting_pages: ["layar-kasir", ...] }` dengan LANGKAH_BERIKUTNYA: *"Beri tahu user: setujui halaman desain ini di DesignKit (/designkit/p/<project_id>) agar task UI bisa dikerjakan. Sementara itu tidak ada task lain yang bisa dikerjakan."*
- Saat task berhasil diambil, perbarui `tasks.design_version` ke versi halaman terbaru.
- **`context.design`** (bila task punya `design_page_key`):
```json
{
  "platform": "web",
  "design_md": "...",
  "css_variables": ":root{ --vk-color-bg:#...; ... }",
  "page": { "key": "layar-kasir", "title": "...", "route": "/kasir", "sections": ["..."], "states": ["empty"], "version": 3, "html": "<...>" }
}
```
`html` disertakan hanya jika ≤ 40 KB; jika lebih, diganti `html_omitted: true` dan agent diinstruksikan memanggil **`get_task_design`** (bukan `get_design_page`, karena itu milik MCP DesignKit).
- **`context.rules` tambahan:** "Implementasikan UI mengikuti desain: struktur, teks, urutan bagian, dan token dari DESIGN.md. Terjemahkan variabel `--vk-*` ke sistem styling proyek. Jangan menambah elemen yang tidak ada di desain tanpa alasan. Pratinjau desain adalah HTML; untuk Mobile (Expo) ikuti token dan struktur, bukan menyalin HTML mentah."

**Tool baru: `get_task_design`** (read-only)
- Input: `{ project_id, page_key?: string, include?: ("design_md"|"html"|"tokens")[] }`. Default tanpa `page_key`: `design_md` + daftar halaman; dengan `page_key`: tambah `html`.
- Output: `{ platform, foundation, status, pages: [{key,title,route,status,version}], design_md?, css_variables?, page?: {key,title,route,sections,states,status,version,html} }`.
- Error `NOT_FOUND` ("desain belum dimulai") jika project tidak punya desain. Tidak pernah mengubah data.

**Tool baru: `link_tasks_to_design`**
- Input: `{ project_id, links: Array<{ task_key: string, design_page_key: string }>(1..100) }`.
- Validasi: task & halaman ada. Aksi: set `design_page_key`, `design_version` = versi halaman terbaru, `design_stale = false`. Output: jumlah tertaut + daftar yang gagal.
- LANGKAH_BERIKUTNYA: periksa apakah ada halaman desain tanpa task UI; jika ada, tambahkan task lewat `create_tasks` (mode `append`).

**Penanda "Desain berubah" (`design_stale`)**
- Saat `save_design_page` menyimpan versi baru, dalam transaksi yang sama: semua task dengan `design_page_key` = halaman itu **dan** status `in_progress`/`done` **dan** `design_version` < versi baru → `design_stale = true` + `events` (`task.design_changed`). Task `todo` tidak ditandai (mereka otomatis membawa versi terbaru saat diambil).
- Dashboard: lencana "Desain berubah" pada kartu; aksi **Abaikan** (set `design_stale = false`, `design_version` = terbaru).
- `get_project_status` melaporkan `tasks_design_changed`; agent menawarkan membuat task pembaruan UI (`create_tasks` append, menyebut halaman & perubahan) atau user mengabaikannya.

### 13.3 Pemilihan task (ringkasan urutan baru `get_next_task`)
`todo` (atau `failed` retryable, atau `in_progress` basi) → semua `depends_on` `done` → **bukan task tergerbang** → `phase` terkecil → prioritas → `position`.

### 13.4 Teks instruksi pembuatan task (GANTI isi §10.4 `prd.md`; simpan di `src/lib/mcp/instructions/`)
```
1. Panggil get_prd dan get_structure. Panggil get_project_status: jika field design != null, panggil get_task_design
   untuk membaca DESIGN.md dan daftar halaman desain.
2. Bagian "architecture" PRD harus memuat KONTRAK API (endpoint, method, bentuk request dan respons). Jika belum ada,
   perbarui bagian itu dulu (save_prd_section) sebelum membuat task.
3. Susun task dengan pola "potongan per fitur", sesuai urutan fase:
   a. Fondasi (dikerjakan paling awal): setup proyek/stack; skema database + migrasi;
      tema dari token desain (jika ada desain: terjemahkan variabel --vk-* ke sistem styling proyek).
   b. Untuk SETIAP fitur, buat tiga task berurutan:
      - UI: bangun tampilan dengan DATA CONTOH yang bentuknya sama persis dengan respons API pada kontrak.
        Isi design_page_key bila ada halaman desain yang sesuai.
      - API: endpoint + logika + akses database untuk fitur itu.
      - Integrasi: hubungkan UI ke API (ganti data contoh), tangani state loading/kosong/error.
   c. Terakhir: pengujian, perapian, dan pengecekan tampilan terhadap desain.
4. depends_on: UI bergantung pada task tema; API bergantung pada skema database; Integrasi bergantung pada UI dan API
   fitur yang sama.
5. Acceptance criteria task UI harus merujuk desain (urutan bagian, teks, token). Task non-UI tidak memakai design_page_key.
6. Satu task = satu perubahan yang bisa diverifikasi (~15-60 menit kerja agent). Maksimal 100 task per panggilan create_tasks.
7. Jika proyek Mobile (Expo): "UI" berarti layar aplikasi. Desain HTML hanya acuan; ikuti token dan struktur.
8. Jika tidak ada desain, tetap pakai pola yang sama tanpa design_page_key.
```

### 13.5 Petunjuk tambahan di `get_project_status` (VibeKit)
Field baru: `design: { status, platform, foundation, approved_pages, total_pages } | null`, `tasks_waiting_design: number`, `tasks_design_changed: number`.

| Kondisi | Tambahan LANGKAH_BERIKUTNYA |
|---|---|
| PRD lengkap, belum ada task, desain belum dimulai | Tanyakan ke user: merancang desain di DesignKit dulu (disarankan untuk project ber-UI) atau langsung membuat task? Jika desain: minta user menekan tombol "Rancang desain di DesignKit" dan memastikan MCP `designkit` terpasang (/designkit/connect). **Jangan memanggil `create_tasks` sebelum user memilih.** |
| Desain sedang berjalan (`planning`…`building`), belum ada task | Desain sedang dikerjakan di DesignKit. Disarankan menunggu sampai selesai sebelum `create_tasks`. |
| Desain `done`, belum ada task | Panggil `get_task_design`, lalu `create_tasks` sesuai §13.4 dengan `design_page_key`. |
| Desain ada, ada task tanpa tautan | Panggil `link_tasks_to_design`, lalu tambahkan task UI yang kurang. |
| `tasks_design_changed` > 0 | Beri tahu user; tawarkan membuat task pembaruan UI atau minta user "Abaikan" di dashboard. |
| `tasks_waiting_design` > 0 | Beri tahu user halaman desain mana yang perlu disetujui di DesignKit. |

### 13.6 Batas sinkronisasi (jujur kepada user)
Sinkron pada **struktur, teks, urutan bagian, warna, font, jarak**, tetapi **tidak dijamin identik sampai piksel**: pratinjau desain berupa HTML statis, sedangkan hasil akhir memakai framework dan perilaku nyata. Pada **Mobile** selisihnya lebih besar karena aplikasi native merender komponen berbeda dari HTML. Tampilkan catatan ini di DesignKit dan sarankan user mengecek hasil per halaman.

### 13.7 Blok aturan agent (ditambahkan ke file aturan yang dihasilkan VibeKit)
```markdown
## Desain (DesignKit)
- Jika project punya desain (get_project_status.design != null): sebelum mengerjakan task UI, baca context.design pada task
  atau panggil get_task_design. Ikuti DESIGN.md dan HTML halaman; jangan menyimpang dari struktur & token.
- Jangan membuat task UI sebelum user memilih antara "desain dulu" atau "langsung task".
- Untuk MEMBUAT/MEREVISI desain: gunakan MCP `designkit` (get_design_status, lalu ikuti LANGKAH_BERIKUTNYA).
  Jika tool designkit tidak tersedia, minta user memasangnya lewat /designkit/connect.
- Jangan mengarang jawaban/persetujuan user (rencana desain, persetujuan halaman). Tunggu user.
```

---
## 14. Teknis Canvas & Renderer

### 14.1 Renderer (`src/design/render.ts`)
`renderFrameHtml({ page, design, device })` menghasilkan dokumen HTML:
```
<!doctype html><html lang="id"><head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="...(§11.1)...">
  <link href="<Google Fonts sesuai fondasi>" rel="stylesheet">
  <style id="vk-tokens">:root{ ...variabel --vk-*... }</style>
  <style id="vk-base">/* reset ringan, body margin 0, font-family var(--vk-font-body), warna var(--vk-color-text), latar var(--vk-color-bg) */</style>
</head><body class="vk-web|vk-mobile"> ...HTML tersanitasi (dengan data-vk-id)... 
  <script nonce="..." id="vk-inspector"> ...skrip inspector... </script></body></html>
```
- Token CSS dibuat dari `tokens` fondasi + `tokens_override`; fungsi yang **sama** dipakai untuk `DESIGN.md` dan export (satu sumber kebenaran).
- `data-vk-id` disisipkan saat penyimpanan (urutan DFS: `v1`, `v2`, …) agar stabil selama versi itu.

### 14.2 Inspector (skrip dalam frame)
- Mode komentar aktif (pesan dari induk) → hover menyorot elemen dengan outline; klik → `postMessage({ type: "vk-select", vk_id, tag, text, rect })` ke induk, lalu mencegah aksi bawaan.
- Mode normal: nonaktif (tidak mengganggu pratinjau).
- Menerima pesan `vk-set-mode` dan `vk-show-pins` hanya dari induk.

### 14.3 Komponen UI (`src/components/design/*`)
`DesignSetup` (pilih jenis & fondasi), `FoundationCard`, `PlanEditor`, `DesignCanvas` (pan/zoom), `PageFrame` (iframe + lencana lint + versi), `DeviceToggle`, `CommentLayer` (pin), `CommentSidebar`, `PageDrawer`, `DesignMdView`, banner **"Menunggu agent"** (prompt salin).

### 14.4 Kondisi khusus UI
- Kosong: "Belum ada halaman. Menunggu agent." · Error polling: banner kecil tanpa memblokir.
- Ponsel (layar sempit): canvas tetap bisa pan/zoom sentuh; sidebar komentar menjadi bottom sheet.

---

## 15. Rencana Build (kerjakan berurutan; tiap butir = 1 commit)

**Definition of Done tiap milestone:** typecheck, lint, test lulus; fitur bisa dicoba manual; `DECISIONS.md` diperbarui; **tidak ada perubahan perilaku fitur lama** (jalankan ulang `scripts/smoke-mcp.ts` lama dan pastikan lulus).

### D0 — Persiapan & migrasi
- [ ] Baca kode yang ada; catat konvensi di `DECISIONS.md`. Buat folder `src/design/`, `src/mcp/designkit/`, `src/components/design/`, route group `src/app/designkit/`.
- [ ] Migrasi aditif: `api_tokens.scopes text[] default '{vibekit}'`, `api_tokens.last_used_by_scope jsonb default '{}'`; tabel `design_foundations`, `design_projects`, `design_pages`, `design_page_versions`, `design_comments`; kolom `tasks.design_page_key`, `tasks.design_version`, `tasks.design_stale default false`.
- [ ] Seed 6 fondasi (§8.2) + `scripts/seed-foundations.ts`; tes kontras token otomatis.

### D1 — Scope token, dua endpoint MCP, koneksi (UJI KOMPATIBILITAS DINI)
- [ ] Helper `authenticateToken(req, requiredScope)` (401 token salah, 403 scope kurang) + tes unit; terapkan ke `/api/mcp` (scope `vibekit`).
- [ ] Endpoint `POST /api/designkit/mcp` (Streamable HTTP, stateless, scope `designkit`) dengan tool awal `get_design_status`; perbarui `last_used_by_scope` per permintaan.
- [ ] UI token: pemilih scope + ubah scope token yang ada (`PATCH /api/app/tokens/:id`).
- [ ] Halaman `/designkit/connect` (token, panduan per harness untuk server `designkit`, prompt salin, banner "belum terhubung").
- [ ] **Uji dua server MCP sekaligus** pada tiap harness yang didukung (Claude Code dan lainnya); catat hasilnya di `docs/compat.md` (kolom baru: "dua server terdaftar bersamaan").

### D2 — Setup & status (DesignKit)
- [ ] `core/design-state`: transisi status (§6) + tes unit.
- [ ] API: foundations, mulai desain, detail, ubah, hapus (`/api/designkit/*`).
- [ ] Layout DesignKit (header sendiri, tautan ← VibeKit), `/designkit` (daftar), `/designkit/p/[id]` (pilih Web/Mobile → fondasi → override → Mulai) + banner "Menunggu agent".

### D3 — Konteks & rencana
- [ ] Tool `get_design_context` (PRD, struktur, token, `html_contract`, `design_md_base`); validator rencana (`core/`) + tool `save_design_plan`.
- [ ] `PlanEditor` + approve/reject.

### D4 — Sanitasi, lint, renderer
- [ ] `design/sanitize.ts` (allowlist) + korpus tes XSS (§16).
- [ ] `design/lint.ts` (L01–L21) + tes per aturan.
- [ ] `design/tokens.ts` (token → CSS), `design/render.ts`, injeksi `data-vk-id`.
- [ ] Tool `save_design_page`, `get_design_page` (+ riwayat versi).

### D5 — Canvas
- [ ] `DesignCanvas` (pan/zoom sentuh & mouse), `PageFrame` (iframe sandbox + CSP + nonce), grid frame, mode fokus.
- [ ] `DeviceToggle` (Web) dan frame perangkat (Mobile) dengan status bar tiruan & safe area.
- [ ] Lencana lint, versi, status halaman; polling events.

### D6 — Komentar & loop kerja
- [ ] Inspector + protokol `postMessage` tervalidasi; `CommentLayer` + `CommentSidebar`.
- [ ] API komentar; tool `list_design_comments`, `resolve_design_comment`.
- [ ] `core/design-work-picker` + tool `get_next_design_work` (atomik) + tes konkurensi.
- [ ] Persetujuan halaman; selesaikan/buka kembali desain.

### D7 — DESIGN.md & export
- [ ] Generator `DESIGN.md`; tool `save_design_notes`; tab DESIGN.md.
- [ ] Export ZIP & HTML tunggal; resources MCP (§9.1).

### D8 — Integrasi ke VibeKit (§4.4, §13)
- [ ] Kartu & tombol DesignKit di halaman project VibeKit; chip di stepper; banner di tab Task.
- [ ] `get_project_status`: field baru + petunjuk (§13.5).
- [ ] `create_tasks`: `design_page_key` + validasi; ganti teks instruksi dengan §13.4.
- [ ] `get_next_task`: gerbang, `context.design`, `waiting_design`, aturan tambahan; tes.
- [ ] Tool `get_task_design` dan `link_tasks_to_design`.
- [ ] Penanda `design_stale` (di `save_design_page`) + lencana & aksi "Abaikan" di kartu task.
- [ ] Generator file aturan agent: tambah blok §13.7.

### D9 — Kualitas & keamanan
- [ ] Tes otorisasi lintas user & lintas scope untuk semua endpoint/tool desain dan tool baru VibeKit.
- [ ] Batas ukuran/jumlah, rate limit, escape komentar.
- [ ] `scripts/smoke-design.ts` (§16.2) lengkap.

### D10 — Polesan
- [ ] Skeleton/empty state, aksesibilitas, bottom sheet komentar di ponsel, performa canvas (render iframe hanya yang terlihat/dekat viewport).

---
## 16. Pengujian

### 16.1 Unit (Vitest)
- **Sanitizer** — korpus vektor wajib dibersihkan: `<script>`, `<img onerror>`, `<svg onload>`, `javascript:` pada `href`/`src`, `<iframe>`, `<object>`, `<embed>`, `<base>`, `<meta http-equiv=refresh>`, `<form action>`, `<link rel=stylesheet>`, `style` berisi `@import`/`expression()`/`url(http…)`, atribut `style` berbahaya, HTML bersarang untuk mengakali parser, entity encoding. Hasil tidak boleh memuat satu pun dari itu; konten aman tetap utuh.
- **Lint** — satu tes positif & negatif per aturan L01–L21.
- **Tokens/render** — token → CSS stabil; override warna utama memilih kontras ≥ 4.5:1; render memuat CSP, nonce unik, dan skrip inspector.
- **Work picker** — prioritas `revise` sebelum `draft`; komentar tertua dulu; klaim basi; tidak mengembalikan halaman yang sedang diklaim; konkurensi (5 pemanggil paralel tidak mendapat halaman sama).
- **State machine desain** — transisi sah/tidak sah (§6).
- **Validator rencana** — batas jumlah, key unik, `feature_key` valid, fase 1 tercakup.

### 16.2 Integrasi & smoke — `scripts/smoke-design.ts` (`--url`, `--token`)
1. Buat project, selesaikan alur sampai PRD lengkap (pakai smoke lama).
2. `get_design_status` → `not_started`; simulasi user memulai desain via API (Web + fondasi).
3. `get_design_context` → `save_design_plan` → approve via API.
4. Loop `get_next_design_work` → `save_design_page` sampai semua `drafted`; periksa hasil lint terstruktur.
5. Tambah komentar via API → `get_next_design_work` bertipe `revise` memuat komentar → `save_design_page` → `resolve_design_comment` → komentar `resolved`.
6. Selesaikan desain (user menyetujui semua halaman via API). Lalu lewat **endpoint VibeKit** (`/api/mcp`): `get_task_design` → `create_tasks` (pola potongan per fitur, task UI ber-`design_page_key`) → `get_next_task` (task non-UI lebih dulu; task UI setelah halaman `approved`, memuat `context.design`).
7. Negatif: HTML berbahaya (dibersihkan + dilaporkan), tool di status salah (`FORBIDDEN_STAGE`), project milik user lain (`NOT_FOUND`), payload tidak valid (`VALIDATION_FAILED` + `PERBAIKI`/`CONTOH_BENAR`).

### 16.3 Uji manual wajib
- Jalankan satu project nyata ("kasir sederhana") untuk **Web** dan satu untuk **Mobile** dari agent sampai desain selesai; periksa canvas di ponsel & desktop; periksa bahwa frame tidak bisa mengakses cookie/aplikasi (uji dengan HTML berisi percobaan akses `parent`/`document.cookie` — harus gagal/terblokir).
- Periksa export dibuka offline.

### 16.4 Tes tambahan (scope, gerbang, sinkron)
- **Scope token:** token `{vibekit}` ditolak (403) di `/api/designkit/mcp`; token `{designkit}` ditolak di `/api/mcp`; token `{vibekit,designkit}` diterima di keduanya; token lama (tanpa kolom scope terisi) tetap bekerja di `/api/mcp`; mengubah scope berlaku seketika; token dicabut → 401 di keduanya; `last_used_by_scope` terisi per endpoint.
- **Batas hak:** tool DesignKit tidak bisa mengubah PRD/struktur/task; `get_task_design` tidak bisa mengubah data desain; semua query dibatasi pemilik project.
- **Gerbang task:** task ber-`design_page_key` dengan halaman belum `approved` tidak pernah dikembalikan `get_next_task`; setelah `approved` baru muncul; bila semua tersisa tergerbang → `waiting_design` + `waiting_pages`; halaman dihapus → task tidak tergerbang + peringatan.
- **`create_tasks`:** `design_page_key` tidak valid → `VALIDATION_FAILED`; `design_version` terisi.
- **`link_tasks_to_design`:** tautan valid berhasil, task/halaman tak ada dilaporkan sebagai gagal, `design_stale` direset.
- **Penanda "Desain berubah":** `save_design_page` versi baru menandai task `in_progress`/`done` yang tertaut dan tidak menandai task `todo`; aksi Abaikan mereset.
- **`get_task_design`:** tanpa desain → `NOT_FOUND`; dengan `page_key` memuat HTML; ukuran HTML besar tetap bisa diambil lewat tool ini.
- **Teks instruksi:** tes snapshot memastikan instruksi `create_tasks` memuat pola UI → API → Integrasi, kontrak API, dan aturan `design_page_key`.
- **Kompatibilitas:** matriks `docs/compat.md` diperluas dengan "dua server terdaftar bersamaan" untuk tiap harness.

---
## 17. Asumsi Default, Roadmap, Risiko

**Asumsi default (boleh dipakai tanpa bertanya):**
- Satu desain per project; platform dikunci setelah ada halaman `drafted`.
- Tidak ada editor HTML manual oleh user (hanya komentar & edit rencana/DESIGN.md). Polling 3 detik. Tanpa publish/domain. Tanpa unggah gambar (placeholder & SVG saja).
- 6 fondasi seed; pemilik dapat menambah.
- Desain Mobile dipratinjau sebagai HTML di frame perangkat; implementasi native (mis. Expo) dikerjakan lewat task.
- Membuat task **tidak diblokir** meski desain belum selesai (hanya disarankan menunggu); yang digerbang adalah **pengambilan task UI**.
- Satu token multi-scope; token lama otomatis hanya ber-scope `vibekit`.

**Roadmap pasca-MVP:** unggah gambar referensi/aset, katalog referensi layout, catatan bebas di canvas, edit teks langsung, varian desain per halaman, pratinjau interaktif antarhalaman (`data-link`), dark mode per fondasi, tautan pratinjau berbagi (tanpa domain kustom), OAuth untuk MCP.

| Risiko | Dampak | Mitigasi |
|---|---|---|
| XSS dari HTML agent | Pengambilalihan sesi | Sanitasi allowlist + iframe sandbox tanpa `allow-same-origin` + CSP + nonce + tes korpus XSS |
| Harness tidak stabil dengan dua server MCP | Salah tool / gagal konek | Uji di D1; nama tool desain berawalan/mengandung `design`; petunjuk memasang server di `get_project_status` |
| Agent lupa/tidak memasang `designkit` | Desain tidak jalan | Banner "belum terhubung", `get_project_status` memberi petunjuk, blok aturan agent |
| Kualitas desain beragam antar model | Hasil kurang rapi | Kontrak HTML ketat, token wajib, design lint dengan `hint`, loop revisi via komentar |
| Hasil kode tidak sama persis dengan desain | Ketidakpuasan user | Token + HTML sebagai acuan, gerbang task UI, kriteria penerimaan merujuk desain, catatan batas sinkron (§13.6) |
| Desain berubah setelah task dikerjakan | Pekerjaan usang | Penanda `design_stale`, task pembaruan |
| Payload HTML besar | Lambat/mahal | Batas 200 KB, versi ≤ 20, render frame lazy |
| Agent melompati persetujuan | Kerja sia-sia | Tool dibatasi status (`FORBIDDEN_STAGE`), teks LANGKAH_BERIKUTNYA tegas, blok aturan agent |
| Performa canvas dengan banyak iframe | Patah-patah | Render hanya frame dekat viewport; frame lain placeholder |

**Pertanyaan terbuka (pemilik produk):** daftar akhir fondasi bawaan; apakah dark mode perlu per-halaman; batas halaman per akun gratis.

---
## 18. Lampiran

### A. Contoh `save_design_page` (potongan HTML yang valid, Web)
```html
<style>
  .kasir { display: grid; grid-template-columns: 1fr 360px; gap: var(--vk-space-5); padding: var(--vk-space-5); }
  .kartu { background: var(--vk-color-surface); border: 1px solid var(--vk-color-border); border-radius: var(--vk-radius-md); padding: var(--vk-space-4); }
  .btn-utama { background: var(--vk-color-primary); color: var(--vk-color-primary-contrast); border: 0;
               border-radius: var(--vk-radius-sm); padding: var(--vk-space-3) var(--vk-space-4); font-size: var(--vk-text-md); }
  @media (max-width: 800px) { .kasir { grid-template-columns: 1fr; } }
</style>
<header class="kartu"><nav aria-label="Menu utama"><a href="#" data-link="stok-barang">Stok</a> · <a href="#" data-link="laporan">Laporan</a></nav></header>
<main class="kasir">
  <section aria-labelledby="judul-barang">
    <h1 id="judul-barang" style="font-family: var(--vk-font-display); font-size: var(--vk-text-2xl)">Kasir</h1>
    <label for="cari">Cari barang</label>
    <input id="cari" type="search" placeholder="Ketik nama barang…" />
    <div data-state="empty" class="kartu">Belum ada barang di keranjang.</div>
  </section>
  <aside class="kartu" aria-label="Ringkasan belanja">
    <p>Total</p><p style="font-size: var(--vk-text-xl)">Rp 24.500</p>
    <button class="btn-utama" type="button">Bayar</button>
  </aside>
</main>
```

### B. Contoh balasan `save_design_page` dengan peringatan
```
STATUS: ok
RINGKASAN: Halaman "layar-kasir" tersimpan sebagai versi 1 (2 peringatan lint).
DATA:
{"page_key":"layar-kasir","version":1,"lint":{"errors":[],"warnings":[
 {"rule":"L15","message":"State 'loading' pada rencana belum ada sebagai [data-state]","count":1,"hint":"Tambah blok data-state=\"loading\""},
 {"rule":"L13","message":"7 nilai jarak bukan kelipatan 4px","count":7,"hint":"Pakai var(--vk-space-*)"}]},
 "sanitized":[{"removed":"onclick","count":2}]}
LANGKAH_BERIKUTNYA:
1. Perbaiki 2 peringatan di atas lalu panggil save_design_page lagi (maks. 2 putaran).
2. Setelah itu panggil get_next_design_work.
```

### C. Prompt awal untuk agent (ditampilkan di banner DesignKit)
```
Lanjutkan desain project VibeKit <project_id> memakai MCP `designkit`: panggil get_design_status dan ikuti
LANGKAH_BERIKUTNYA di setiap balasan.
```

### D. Konfigurasi dua server MCP (VERIFIKASI ke dokumentasi terbaru tiap harness)
- **Claude Code:**
  - `claude mcp add --transport http vibekit https://<domain>/api/mcp --header "Authorization: Bearer <TOKEN>"`
  - `claude mcp add --transport http designkit https://<domain>/api/designkit/mcp --header "Authorization: Bearer <TOKEN>"`
- **Codex / Antigravity / IDE lain:** daftarkan dua server bertipe HTTP/Streamable HTTP dengan header Authorization yang sama (token yang sama jika ber-scope dua-duanya). Cek berkas/menu konfigurasi MCP pada versi yang dipakai.
- **Jembatan (jika HTTP/header tidak didukung):** dua server stdio `npx -y mcp-remote https://<domain>/api/mcp --header "Authorization: Bearer <TOKEN>"` dan `npx -y mcp-remote https://<domain>/api/designkit/mcp --header "Authorization: Bearer <TOKEN>"` (verifikasi sintaks pada versi `mcp-remote` terbaru).

### E. Prompt pembuka untuk model pengembang (tempel di agent)
```
Baca prd.md dan prd-designkit.md. Program VibeKit sudah berjalan: baca kode yang ada dan ikuti konvensinya.
Kerjakan prd-designkit.md §15 berurutan mulai D0, satu butir per commit, perubahan aditif saja
(jangan mengubah perilaku fitur lama kecuali yang tercantum di §4.4 dan §13).
Verifikasi API library ke dokumentasi terbaru sebelum dipakai. Setelah tiap butir jalankan
pnpm typecheck && pnpm lint && pnpm test. Catat keputusan di DECISIONS.md. Mulai dari D0.
```

---
*Akhir dokumen.*
