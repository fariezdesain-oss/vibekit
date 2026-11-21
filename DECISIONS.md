# DECISIONS.md — Catatan Keputusan Teknis & Versi Library VibeKit

Dokumen ini mencatat seluruh keputusan arsitektur, versi paket yang diverifikasi, dan penyelesaian ambiguitas selama pembangunan VibeKit sesuai `prd.md`.

## Versi Library Terpasang (Baseline M0)
- **Next.js**: `16.4.6` (App Router, `runtime = "nodejs"` untuk `/api/mcp`)
- **React / React DOM**: `19.3.0`
- **TypeScript**: `^5` (`strict: true`)
- **Tailwind CSS**: `4.3.3` (`@tailwindcss/turbopack`)
- **Vitest**: `5.1.0`
- **Zod**: `4.6.7` (untuk validasi terpusat `src/lib/schemas`)
- **lucide-react**: `1.73.0`
- **Drizzle ORM / Kit**: `drizzle-orm@0.45.4` + `drizzle-kit@0.31.11`
- **PostgreSQL Driver**: `pg@8.23.1` (`@types/pg@8.23.1`)
- **Auth**: `better-auth@1.7.25` (email+password, `usePlural: true`, tabel `users`/`sessions`/`accounts`/`verifications` dengan `id` bertipe `text` hasil generate CLI)
- **MCP SDK**: `@modelcontextprotocol/sdk@1.32.2` (`WebStandardStreamableHTTPServerTransport` stateless + `enableJsonResponse: true` di `/api/mcp`)
- **Data Fetching Klien**: `@tanstack/react-query@5.107.1` (polling events 3 detik)
- **Mind Map**: `@xyflow/react@12.12.1` (tata letak otomatis kiri→kanan untuk RootNode, FeatureNode, SubFeaturePanel)
- **Markdown Render**: `react-markdown@10.1.0` + `remark-gfm@4.0.1` (tanpa raw HTML / tanpa `rehype-raw`)
- **Kanban Drag & Drop**: `@dnd-kit/core@6.3.1` + `@dnd-kit/sortable@10.0.0` + `@dnd-kit/utilities@3.2.2`
- **Rate Limit**: `@upstash/ratelimit@2.2.1` + `@upstash/redis@1.41.0` (60 req/menit per token pada `/api/mcp`, fallback no-op bila env kosong)

## Keputusan Arsitektural
1. **Next.js 16 Proxy & `cacheComponents`**:
   - Sesuai `node_modules/next/dist/docs`, `middleware.ts` telah deprecated dan diganti oleh `src/proxy.ts`. VibeKit menggunakan `src/proxy.ts` untuk optimistic redirect `/app/*` ke `/login`, sekaligus validasi sesi penuh di server layout & route handlers.
   - `cacheComponents` & `partialPrefetching` dinonaktifkan di `next.config.ts` karena tidak mendukung segmen konfigurasi `export const runtime = "nodejs"` pada `/api/mcp/route.ts` (§5, §20) dan berpotensi menahan state form antar-project via `<Activity>`.
2. **Pemisahan Lapisan (`src/core/*` vs `src/db/*` vs `src/mcp/*` vs `src/app/*`)**: Logika domain murni (state machine, validator struktur/task, task picker, pencocokan template) ditempatkan di `src/core/*` tanpa ketergantungan HTTP atau Drizzle agar mudah diuji unit secara deterministik.
3. **Database Driver**: Menggunakan `drizzle-orm/node-postgres` (`pg.Pool` dengan `max: 5`), bukan `neon-http`, karena transaksi interaktif dan `SELECT ... FOR UPDATE SKIP LOCKED` wajib untuk `get_next_task`, `save_structure`, dan pencatatan `events` atomik.
4. **Bahasa Default**: Bahasa Indonesia sebagai bahasa default antarmuka, pesan error MCP, dan `LANGKAH_BERIKUTNYA` (§0.7), dengan dukungan `language: "en"` per project.
5. **Polling 3 Detik**: Menggunakan TanStack Query polling ke `/api/app/projects/:id/events?after=<id>` alih-alih WebSocket/SSE agar kompatibel penuh dengan deployment serverless Vercel Hobby.
6. **Target Platform, Storage Mode, & 18 Starter Templates (`docs/adr/0001-platform-storage-template-matching.md`)**: Menambahkan preferensi `platforms` (`web`, `desktop`, `mobile` termasuk kombinasi multi-platform) dan `storage_mode` (`local` vs `non_local`) pada `projects` (`drizzle/0007_natural_jubilee.sql`), beserta katalog 18 starter template di `templates-repo.ts` yang difilter otomatis.
7. **Human-in-the-Loop Approval Gates (`docs/adr/0002-human-in-the-loop-approval-gates.md`)**: Menambahkan kolom persetujuan `structure_approved_at`, `prd_approved_at`, dan `execution_approved_at` (`drizzle/0008_lethal_spirit.sql`) serta endpoint `POST /api/app/projects/[id]/approve` agar pengguna meninjau peta fitur, PRD, dan papan Kanban sebelum MCP melanjutkan tahap berikutnya (`Lanjut ke PRD`, `Buka Kanban Task`, `Kerjakan Agent`).
8. **Batas Input & Panduan Klarifikasi (Evolusi Pasca-M10)**:
   - Batas panjang ide aplikasi dinaikkan dari 2.000 menjadi `10.000` karakter dan jawaban pertanyaan teks menjadi `5.000` karakter (`src/lib/schemas/project.ts`, `src/lib/schemas/questions.ts`) agar pengguna dapat menjelaskan kebutuhan aplikasi secara rinci.
   - Jumlah pertanyaan klarifikasi diperluas dari 3–7 menjadi `3–8` (panduan default 6–7 butir) dan opsi `multi_select` tidak dibatasi `max_select` pada instruksi MCP agar pengguna bebas memilih atau menambahkan chip kustom.
9. **Pencabutan Token API (Hard-Delete)**: `revokeUserToken` (`src/db/repositories/tokens-repo.ts`) menghapus baris token secara permanen dari `api_tokens` saat dicabut dari dashboard (kolom `revoked_at` tetap dipertahankan pada skema database demi kompatibilitas migrasi).
10. **Validasi API Manual Task & Template**:
    - `PATCH /api/app/projects/[id]/tasks/[key]` menolak body `{}` kosong (`VALIDATION_FAILED`) dan `POST /api/app/projects/[id]/tasks` memvalidasi `depends_on` & siklus lewat `validateSingleTaskDependencies`.
    - `start_project` (MCP) dan `POST /api/app/projects` memvalidasi `template_slug` terhadap katalog template aktif.
    - `complete_task` dan `fail_task` ikut menegakkan gerbang `executionApproved` pada `stage === "tasks"` secara konsisten dengan `get_next_task`.
11. **Stateless Streamable HTTP `405` untuk `GET`/`DELETE` di `/api/mcp`**:
    - `WebStandardStreamableHTTPServerTransport` pada `@modelcontextprotocol/sdk@1.32.2` tidak otomatis membalas `405` pada `GET` di mode stateless (`sessionIdGenerator: undefined`), sehingga stream SSE `200` langsung terputus oleh `server.close()` dan memicu retry loop `standalone SSE stream: exceeded 5 retries without progress` di klien MCP.
    - `handleMcpHttpRequest` (`src/mcp/http-handler.ts`) kini mengembalikan `HTTP 405 Method Not Allowed` (`Allow: POST`) untuk `GET` dan `DELETE` setelah autentikasi, sesuai spesifikasi MCP Streamable HTTP (`2025-03-26`), dan panduan `mcp-remote` menyertakan `--transport http-only`.
12. **Sinkronisasi Perubahan Hulu (Jawaban & Fitur Tambahan) ke PRD & Task**:
    - Menambahkan modul domain `src/core/sync-state.ts` (`computeProjectSyncState`, `findUncoveredFeatureKeys`) berbasis watermark ID pada tabel `events` tanpa migrasi skema baru.
    - Jika pengguna memperbarui jawaban (`Kirim Jawaban`) atau menambah/mengedit fitur (`Tambah Fitur` → `Simpan Perubahan`) saat project sudah berada di tahap `prd`/`tasks`/`implementation`/`done`, `get_project_status` mengembalikan `sync_required` & `uncovered_features` serta mengarahkan agent memperbarui PRD (`save_prd_section`) dan menambahkan task (`create_tasks` `mode: "append"` bila ada task yang sudah dikerjakan, serta membuka kembali `stage` dari `done` ke `implementation`/`tasks`).
13. **Pengerasan State Machine `done`, Anti-Loop Retry Task, & Pembersihan Sesi Akun**:
    - `assertAllowedStageForTool` (`src/core/state-machine.ts`) kini mengizinkan `save_prd_section` dan `create_tasks` pada `stage === "done"` agar sinkronisasi perubahan hulu (poin 12) tidak terblokir `FORBIDDEN_STAGE`.
    - `task-picker.ts` dan `claimNextTaskTx` (`src/db/repositories/tasks-repo.ts`) menerapkan `MAX_RETRYABLE_ATTEMPTS = 3` dan memprioritaskan task `todo` / `in_progress` basi di atas task `failed` (`retryable = true`) untuk mencegah *infinite retry loop* setelah `fail_task`.
    - `DELETE /api/app/account` memanggil `getAuth().api.signOut({ headers })` sebelum menghapus akun agar cookie sesi Better Auth (`cookieCache`) ikut dibersihkan.
    - Seluruh sisa teks `nextSteps` pada `get_project_status`, `get_next_task`, `complete_task`, dan `fail_task` dipusatkan ke `src/mcp/instructions/{id,en}.ts` agar konsisten untuk proyek `id` maupun `en`.
14. **Penambahan Produk Aditif DesignKit (`prd-designkit.md` D0–D10)**:
    - Dependensi baru terverifikasi: `parse5@8.1.1` (sanitasi HTML allowlist + injeksi `data-vk-id`), `css-tree@3.2.1` + `@types/css-tree@3.2.0` (sanitasi CSS & Design Lint L01–L21), `fflate@0.8.3` (export ZIP offline), dan `react-zoom-pan-pinch@4.2.0` (infinite canvas pan/zoom).
    - Migrasi DB 100% aditif (`drizzle/0009_long_dormammu.sql`): 5 tabel baru (`design_foundations`, `design_projects`, `design_pages`, `design_page_versions`, `design_comments`), kolom `api_tokens.scopes` (default `{vibekit}`) & `last_used_by_scope`, serta `tasks.design_page_key`, `design_version`, `design_stale`.
    - Server MCP terpisah `POST /api/designkit/mcp` (scope `designkit`, 9 tools + 2 resources) berbagi transport stateless + `405` guard bersama `/api/mcp` (`src/mcp/http-handler.ts`).
    - Preview canvas terisolasi dengan `<iframe sandbox="allow-scripts" srcdoc=...>` (tanpa `allow-same-origin`), meta CSP ketat + nonce acak per render, lazy-render via `IntersectionObserver`, dan validasi `event.source` + Zod pada `postMessage`.
    - Integrasi ke VibeKit bersifat opsional & aditif: `get_task_design`, `link_tasks_to_design`, gerbang `waiting_design` pada `get_next_task`, penanda `design_stale` saat halaman direvisi, kartu/chip DesignKit, serta blok `## Desain (DesignKit)` di `agent-rules.ts`.
15. **Pengerasan Keamanan, Konkurensi, Performa, & Kelengkapan Integrasi DesignKit (`docs/adr/0003-designkit-additive-dual-mcp.md`)**:
    - `startDesignProjectTx` memverifikasi kepemilikan `projects.userId` sebelum mengecek kelengkapan PRD agar non-pemilik selalu menerima `404 NOT_FOUND`.
    - `saveDesignPlanTx` mengunci rencana desain untuk `source: "user"` maupun `"mcp"` begitu status keluar dari `planning`/`plan_ready` atau ada halaman yang bukan `planned`.
    - `pickNextDesignWork` & `claimNextDesignWorkTx` ikut memprioritaskan halaman berstatus `revising` meskipun belum memiliki komentar `open`; `setDesignPageApprovalTx` menolak `approve` (`409 CONFLICT`) pada halaman `planned` atau yang masih memiliki komentar `open`.
    - `saveDesignPageTx` memakai row lock `FOR UPDATE` saat menaikkan versi halaman; `completeTaskTx` otomatis mereset `designStale: false`.
    - Sanitasi CSS (`src/design/sanitize.ts`) dipindahkan penuh ke AST walker `css-tree` (fail-closed, decoding CSS escape, dan pembatasan `data:image/*`), serta fallback HTML export ZIP di-escape.
    - `listUserDesignProjects` memakai 5 batch query konstan (`inArray`), `getProjectStatusTool` menghapus 2 query `tasks` redundan, dan `GET /api/app/projects/[id]/events?tail=1` dipakai untuk inisialisasi polling tanpa replay riwayat lama.
    - Dilengkapi petunjuk `get_project_status` untuk DesignKit, lencana & banner desain di Kanban, `PageFocusModal` (riwayat versi + detail lint + pin komentar frame), dan E2E `scripts/smoke-design.ts`.
16. **Penyimpanan Terenkripsi Token API untuk Lihat & Salin Ulang (`api_tokens.encrypted_token`)**:
    - Menambahkan kolom nullable `encrypted_token` pada `api_tokens` (`drizzle/0010_encrypted_api_tokens.sql`) menggunakan enkripsi **AES-256-GCM** dengan HKDF SHA-256 dari `API_TOKEN_ENCRYPTION_KEY` atau fallback `BETTER_AUTH_SECRET`, sementara `token_hash` (SHA-256) tetap menjadi indeks autentikasi Bearer `/api/mcp` dan `/api/designkit/mcp`.
    - Daftar token SSR/API hanya mengekspos `prefix` dan flag boolean `canReveal`; dekripsi dilakukan on-demand melalui `POST /api/app/tokens/[id]/reveal` (`Cache-Control: no-store`), sedangkan token lama (`encrypted_token IS NULL`) dapat diperbarui nilainya lewat `POST /api/app/tokens/[id]/rotate` tanpa mengubah nama dan scope.
17. **Canvas DesignKit Ala Google Stitch (`src/design/canvas-flow.ts`, `CanvasToolbar`, `CanvasPromptBar`)**:
    - Kanvas menyajikan layar halaman secara horizontal berderet tanpa kartu berat, dilengkapi toolbar alat (`Pilih [V]`, `Area & Komen [C]`, `Prototipe [P]`, `Fit [Shift+1]`), aksi cepat per layar terpilih, panel `CommentSidebar` yang dapat di-minimize untuk memperluas kanvas, drag-panning bebas di semua mode (termasuk di atas iframe), serta tombol zoom ringkas (`-`, `+`, `Reset`) tanpa overlay konektor garis maupun minimap agar layar desain tetap bersih.
    - Mode `Prototipe` tetap membaca atribut `data-vk-target` tombol/tautan saat diklik untuk animasi `zoomToElement` ke layar tujuan tanpa menampilkan garis penghubung SVG permanen di kanvas.
    - `CanvasPromptBar` memusatkan revisi per area maupun seluruh layar di tengah bawah canvas, terhubung ke endpoint komentar yang sudah ada serta tombol `Salin prompt` siap tempel ke agent MCP eksternal (tanpa mengubah skema DB).
18. **Penyempurnaan Komunikasi MCP DesignKit (`add_design_page`, Turn Indicator, Auto-Reopen & Claim Reset)**:
    - Menambahkan tool MCP `add_design_page` (`src/mcp/designkit/tools/add-design-page.ts`) agar AI agent dapat menambah layar baru saat fase `plan_ready` atau `building` tanpa menimpa rencana yang sudah berjalan.
    - Menurunkan `STALE_DESIGN_CLAIM_MS` menjadi 10 menit, mereset `claimed_at` saat komentar baru atau `request_revision` masuk, otomatis membuka ulang status proyek `done -> building` saat user mengirim komentar baru, serta menormalisasi `data-link` menjadi `data-vk-target` di sanitizer.
    - `DesignWorkspace` dan `CanvasPromptBar` memakai `getDesignWorkspaceTurnState` untuk membedakan giliran Agent vs User secara jujur serta menyediakan 1-klik `Salin prompt antrean` saat komentar terbuka bertambah.
19. **19 Brand Foundations + Katalog 34 Gaya UI/UX + Kontrak Tombol Interaktif (`drizzle/0011_design_ui_style.sql`, `src/design/styles/catalog.ts`)**:
    - Memperluas katalog foundation menjadi 19 Brand Foundations (`Ramp`, `Cal.com`, `Raycast`, ..., `Ditto`) dengan preview font & swatch serta mempertahankan 6 fondasi klasik pada tab sekunder.
    - Menambahkan kolom `design_projects.ui_style` dan katalog terstruktur 34 Gaya UI/UX yang dipadukan di `resolveDesignTokens`, `renderFrameHtml` (`<style id="vk-style">` interaktif), `DESIGN.md`, ZIP export, serta payload MCP (`get_design_status`, `get_design_context`, `get_next_design_work`, `get_task_design`) dan aturan lint `L18` untuk tombol semantik interaktif.
20. **Audit Menyeluruh & Pengerasan Keamanan/Kualitas (Fase 1-7)**:
    - **OAuth 2.1, CSRF & Keamanan Transport (`src/core/oauth.ts`, `src/db/repositories/oauth-repo.ts`, `src/app/api/oauth/*`, `src/lib/csrf.ts`, `next.config.ts`)**: Memperketat `extractClientIp` (mengabaikan header spoofable `cf-connecting-ip` secara default), mode *fail-closed* `checkRateLimit`, perlindungan SSRF IPv6 & DNS pinning CIMD (`node:https`), `family_id` pada `oauth_auth_codes` untuk mencegah revoke lintas kode, pencocokan ephemeral loopback port RFC 8252 §7.3 pada `/oauth/authorize` dan `decision`, pengecekan ganda `Basic`/form credentials + `WWW-Authenticate` + `invalid_target`/`invalid_scope`, penerbitan `refresh_token` bersyarat `offline_access`, validasi same-origin (`Sec-Fetch-Site` + `Origin`) + `disableCookieCache: true` pada rute mutasi sensitif akun & API token, serta header global `X-Frame-Options: DENY` dan `frame-ancestors 'none'`.
    - **Integritas Domain, Migrasi & State Machine VibeKit + DesignKit**: Memisahkan `executionApproved` dari `hasStartedWork` di `KanbanBoard`, mengevaluasi watermark sinkronisasi `computeProjectSyncState` secara independen per lapisan hilir terhadap `answersSubmittedId`, memperhitungkan sesi OAuth 2.1 aktif & legacy fallback di `hasUserConnectedScope`, menambahkan row lock `FOR UPDATE` pada `clearDesignPageVersionsTx`, `linkTasksToDesignTx`, dan `upsertAnswerTx`, memblokir penimpaan halaman `approved` oleh MCP/UI, mengarahkan `syncNextSteps` ke `/map` saat `hasTasks === true`, memusatkan instruksi `waiting_design` ke `src/mcp/instructions/*`, menyaring resource `design-md` dan query project berdasarkan `scopedProjectId`, serta melengkapi snapshot Drizzle `0011`–`0014` tanpa drift skema.
    - **UI/Kanvas & Desain (`DesignWorkspace`, `useSmoothCanvasWheel`, `QuestionForm`, `KanbanBoard`, `sanitize.ts`, `lint.ts`)**: Membatalkan animasi internal `react-zoom-pan-pinch` saat wheel masuk dan mencegah pan/zoom race pada canvas & wheel target non-canvas, menyelaraskan `canCompleteDesignWorkspace` di UI agar mewajibkan status `drafted`/`approved`, melindungi DOM attribute inspector dengan `Element.prototype`, mengamankan sanitizer data-URI (tanpa `image/svg+xml`) sekaligus mengizinkan `<linearGradient>`/`<stop>`, adaptasi kontras mode gelap untuk fondasi gelap (`railway`), dan memperluas aturan lint (`L14` `rem`/`em`, `L19` hex 3-digit).
