# VibeKit + DesignKit Remediation & Completion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Memperbaiki seluruh temuan bug kritis, celah keamanan, bottleneck performa, kesenjangan integrasi MCP/UI, smoke test, dan dokumentasi pada VibeKit + modul aditif DesignKit secara bertahap satu per satu hingga siap commit & deploy.

**Architecture:** Mempertahankan pemisahan lapisan murni (`src/core/*` domain deterministik, `src/design/*` engine HTML/CSS/ZIP, `src/db/repositories/*` akses transaksional `pg.Pool`, `src/mcp/*` adaptor MCP tipis, `src/app/*` & `src/components/*` UI/API). Seluruh perbaikan dilakukan secara aditif, kompatibel mundur untuk project VibeKit lama, dan mengikuti standar antislop (`during`) pada perubahan UI.

**Tech Stack:** Next.js 16.4.6 (App Router, `src/proxy.ts`), React 19.3, TypeScript `strict: true`, Tailwind CSS v4, PostgreSQL (`pg.Pool` `max: 5`) + Drizzle ORM 0.45, Better Auth 1.7, `@modelcontextprotocol/sdk` 1.32, Zod 4.6, `parse5` 8.1, `css-tree` 3.2, `fflate` 0.8, TanStack Query 5, Vitest 5.

**Spec:** `prd.md`, `prd-designkit.md`, `DECISIONS.md`, dan hasil audit di artifact `vibekit-project-review.md`.

## Global Constraints

- Wajib menggunakan `pg.Pool` (`drizzle-orm/node-postgres`, `max: 5`), bukan `neon-http`.
- TypeScript `strict: true`; tanpa `any` kecuali dibenarkan komentar; satu sumber kebenaran Zod di `src/lib/schemas/*`.
- Setelah setiap task, wajib lulus `pnpm typecheck && pnpm lint && pnpm test`.
- Semua teks antarmuka & pesan error pengguna berbahasa Indonesia (default), **tanpa karakter em dash (`—`)** pada teks UI yang baru dibuat/diedit (antislop R-02).
- Setiap elemen UI baru harus lolos antislop `during` Delivery Gate: kontras WCAG AA (`≥ 4.5:1` teks normal, `≥ 3:1` teks besar/batas non-teks) di mode terang & gelap (R-25, R-34), navigable dengan keyboard + `Escape` untuk modal (R-32), state kosong/loading/error eksplisit (R-27), tap target mobile `≥ 44px` tanpa horizontal overflow (R-03), dan tanpa tombol mati (R-26).
- State machine policy (disepakati): tolak `approve` halaman DesignKit (`409 CONFLICT`) bila masih `planned` atau ada komentar `open`; reset `designStale = false` saat `complete_task`; tetap izinkan `complete_task`/`fail_task` pada task berstatus `todo` maupun `in_progress` demi backward-compatibility.

## Review Focus

- **IDOR probe lintas-user pada `POST /api/designkit/projects/:id`:** user lain yang mengirim UUID project milik korban wajib selalu menerima `404 NOT_FOUND`, baik PRD korban `0/7` maupun `7/7` (Task 2).
- **Obfuscated CSS pada `save_design_page`:** payload seperti `background: url(/*x*/https://evil.com/p.png)`, `@\69mport "https://evil.com/a.css"`, dan `url(data:text/html,<svg>)` wajib dibersihkan lewat AST `csstree` tanpa menyisakan URL eksternal atau non-image `data:` URI (Task 4).
- **Konkurensi `save_design_page` pada `pageKey` sama:** dua panggilan paralel harus terserialisasi dengan `FOR UPDATE` pada baris `design_pages` sehingga versi naik berurutan tanpa error unique constraint `500` (Task 3).
- **Project panjang (>100 event) membuka Kanban/PRD/DesignKit:** poll pertama `useProjectEvents` wajib langsung menyimak ekor event (`latestEventId`) tanpa rentetan `router.refresh()` berulang tiap 3 detik (Task 5).
- **Aksesibilitas Focus Mode modal & approval error:** pengguna keyboard bisa membuka/menutup `PageFocusModal` dengan `Enter`/`Escape`, melihat loading/empty/error state versi, dan error `409` saat klik `Setujui` pada halaman berkomentar terbuka tampil jelas di UI (Task 8).

---

### Task 1: Sinkronisasi Dependensi Lokal & Baseline Verification

**Files:**
- Verify: `package.json`, `pnpm-lock.yaml`

**Interfaces:**
- Consumes: `package.json` & `pnpm-lock.yaml` saat ini di working tree.
- Produces: Lingkungan lokal sehat yang mampu menjalankan `pnpm typecheck`, `pnpm lint`, dan `pnpm test` tanpa error dependensi hilang.

- [ ] **Step 1: Jalankan sinkronisasi `node_modules`**

Run: `pnpm install --frozen-lockfile` (atau `pnpm install` bila lockfile perlu penyesuaian).
Expected: Selesai dengan exit code 0 tanpa `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 2: Verifikasi baseline typecheck, lint, dan seluruh unit/integration test**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: Semua perintah keluar dengan exit code 0 (catat jumlah test lulus sebagai baseline).

---

### Task 2: Perbaikan IDOR `startDesignProjectTx` & Proteksi Edit Rencana Desain (`PUT /plan`)

**Files:**
- Modify: `src/db/repositories/design-projects-repo.ts:106-194`
- Modify: `src/db/repositories/design-pages-repo.ts:24-136`
- Modify: `src/components/design/PlanEditor.tsx:33-225`
- Modify: `src/components/design/DesignWorkspace.tsx:234-240`
- Test: `tests/unit/design-setup-and-plan-guards.test.ts` (Create)

**Interfaces:**
- Consumes: `startDesignProjectTx`, `saveDesignPlanTx` dari `src/db/repositories/design-*-repo.ts`.
- Produces:
  - `startDesignProjectTx(...)`: cek kepemilikan `projects.userId === params.userId` di dalam transaksi *sebelum* mengecek kelengkapan PRD; mengembalikan `{ ok: false, code: "NOT_FOUND", message }` untuk non-pemilik.
  - `saveDesignPlanTx(...)`: menolak `{ ok: false, code: "CONFLICT", errors }` untuk **semua** `source` (`"mcp"` maupun `"user"`) apabila `design.status !== "planning" && design.status !== "plan_ready"` atau `existingPages.some((p) => p.status !== "planned")`.
  - `PlanEditorProps`: tambah `canEdit: boolean`; saat `canEdit === false`, sembunyikan/nonaktifkan tombol ubah urutan/hapus/simpan dan tampilkan pesan informasi non-destruktif.

- [ ] **Step 1: Tulis failing tests untuk IDOR `startDesignProjectTx` dan guard `saveDesignPlanTx` (`source: "user"`)**

Buat `tests/unit/design-setup-and-plan-guards.test.ts` dengan mock `@/db/client` dan `@/db/repositories/prd-repo`:
- `test("startDesignProjectTx returns NOT_FOUND before checking PRD completeness for non-owner")`: pastikan `getPrdCompletenessForProject` tidak dipanggil atau hasil tetap `NOT_FOUND` (bukan `DESIGN_NOT_READY`) saat project bukan milik `userId`.
- `test("saveDesignPlanTx rejects source='user' with CONFLICT when design status is building")`: pastikan `tx.delete` tidak pernah dipanggil dan hasil `{ ok: false, code: "CONFLICT" }`.
- `test("saveDesignPlanTx rejects source='user' with CONFLICT when any page is already drafted/approved")`: pastikan `tx.delete` tidak dipanggil.

- [ ] **Step 2: Jalankan test untuk memastikan gagal sebelum perbaikan**

Run: `pnpm vitest run tests/unit/design-setup-and-plan-guards.test.ts`
Expected: FAIL pada ketiga skenario di atas.

- [ ] **Step 3: Perbaiki `startDesignProjectTx` di `src/db/repositories/design-projects-repo.ts`**

Pindahkan query verifikasi `projects` (`eq(projects.id, params.projectId)` dan `eq(projects.userId, params.userId)`) menjadi langkah **pertama** sebelum memanggil `getPrdCompletenessForProject(params.projectId)` dan `ensureFoundationRowInDb(params.foundationSlug)`. Validasi format input dasar (`foundationSlug`, kontras hex) tetap boleh di awal, tetapi semua query terkait `projectId` wajib setelah kepemilikan terkonfirmasi.

- [ ] **Step 4: Perbaiki `saveDesignPlanTx` di `src/db/repositories/design-pages-repo.ts`**

Ubah kondisi guard di baris 56-65 agar berlaku untuk `source: "mcp"` maupun `source: "user"`:
tolak `CONFLICT` apabila `(design.status !== "planning" && design.status !== "plan_ready") || existingPages.some((p) => p.status !== "planned")`.

- [ ] **Step 5: Sinkronkan UI `PlanEditor.tsx` & `DesignWorkspace.tsx`**

Teruskan `canEdit={(status === "planning" || status === "plan_ready") && pages.every((p) => p.status === "planned")}` dari `DesignWorkspace.tsx` ke `PlanEditor.tsx`. Saat `!canEdit`, sembunyikan tombol `Simpan Urutan`, naik/turun, dan hapus halaman serta tampilkan teks jelas bahwa rencana terkunci karena halaman desain sudah mulai dibuat.

- [ ] **Step 6: Jalankan verifikasi penuh & commit**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: Semua PASS.

```bash
git add src/db/repositories/design-projects-repo.ts src/db/repositories/design-pages-repo.ts src/components/design/PlanEditor.tsx src/components/design/DesignWorkspace.tsx tests/unit/design-setup-and-plan-guards.test.ts
git commit -m "fix(designkit): enforce ownership before PRD check and guard plan edits after drafting"
```

---

### Task 3: Perbaikan State Machine DesignKit (`revising`, `approve`), Row Lock Versi, & Reset `designStale`

**Files:**
- Modify: `src/core/design-work-picker.ts:27-64`
- Modify: `src/db/repositories/design-pages-repo.ts:183-537`
- Modify: `src/app/api/designkit/projects/[id]/pages/[key]/approve/route.ts:1-26`
- Modify: `src/app/api/designkit/projects/[id]/pages/[key]/request-revision/route.ts:1-26`
- Modify: `src/components/design/DesignWorkspace.tsx:91-101`
- Modify: `src/db/repositories/tasks-repo.ts:649-705`
- Test: `tests/unit/design-work-picker.test.ts`, `tests/unit/design-page-lifecycle.test.ts` (Create), `tests/unit/task-design-sync.test.ts`

**Interfaces:**
- Consumes: `DesignWorkCandidate`, `setDesignPageApprovalTx`, `saveDesignPageTx`, `completeTaskTx`.
- Produces:
  - `pickNextDesignWork(pages, now)`: memilih halaman `revising` (dengan atau tanpa komentar `open`, prioritas: yang punya komentar `open` terlama dulu, lalu `revising` tanpa komentar berdasarkan `position`, baru `planned`).
  - `setDesignPageApprovalTx(params)`: mengembalikan discriminated union `{ ok: true; page } | { ok: false; code: "NOT_FOUND" | "CONFLICT"; message: string }`. Untuk `action === "approve"`, tolak `CONFLICT` jika `page.status === "planned"` atau ada komentar `open` pada halaman tersebut.
  - `saveDesignPageTx`: mengunci baris target dengan `SELECT ... FROM design_pages WHERE project_id = ... AND key = ... FOR UPDATE` sebelum menghitung `nextVersion = page.version + 1`.
  - `completeTaskTx`: menyertakan `designStale: false` saat memperbarui task menjadi `done`.

- [ ] **Step 1: Tulis failing tests di `tests/unit/design-work-picker.test.ts` & `tests/unit/design-page-lifecycle.test.ts`**

Assertions wajib:
- `pickNextDesignWork`: halaman `status: "revising"` dengan `openCommentCount: 0` dikembalikan sebagai `{ type: "revise", page }`; halaman dengan komentar `open` tetap lebih diprioritaskan daripada `revising` tanpa komentar.
- `setDesignPageApprovalTx({ action: "approve" })`: menolak `{ ok: false, code: "CONFLICT" }` untuk halaman `planned` dan untuk halaman yang masih memiliki `>= 1` komentar `open`; sukses untuk halaman `drafted` dengan `0` komentar `open`.
- `saveDesignPageTx`: memanggil query lock `FOR UPDATE` di dalam transaksi sebelum membaca/menaikkan `version`.
- `completeTaskTx`: memverifikasi payload update menyetel `designStale: false`.

- [ ] **Step 2: Jalankan test untuk memastikan gagal**

Run: `pnpm vitest run tests/unit/design-work-picker.test.ts tests/unit/design-page-lifecycle.test.ts`
Expected: FAIL.

- [ ] **Step 3: Perbarui `pickNextDesignWork` (`src/core/design-work-picker.ts`) dan SQL `claimNextDesignWorkTx` (`src/db/repositories/design-pages-repo.ts`)**

Pada `pickNextDesignWork`, perluas filter `reviseCandidates` menjadi `p.openCommentCount > 0 || p.status === "revising"`, dengan urutan: memiliki komentar `open` terlebih dahulu (`oldestOpenCommentAt` ASC), lalu `position` ASC.
Samakan klausa `WHERE` dan `ORDER BY` di `claimNextDesignWorkTx`:
- `work_type = 'revise'` jika `EXISTS (open comment) OR dp.status = 'revising'`.
- `WHERE` menerima `EXISTS (open comment) OR dp.status = 'revising' OR dp.status = 'planned'`.

- [ ] **Step 4: Perketat `setDesignPageApprovalTx`, route handlers, dan `DesignWorkspace.handlePageAction`**

- Ubah return type `setDesignPageApprovalTx` menjadi `{ ok: true, page } | { ok: false, code: "NOT_FOUND" | "CONFLICT", message }`.
- Jika `action === "approve"`: cek `page.status === "planned"` (atau `!page.html`) → `CONFLICT`; cek jumlah komentar `open` > 0 → `CONFLICT`.
- Jika `action === "request_revision"`: cek `page.status === "planned"` → `CONFLICT` (tidak masuk akal merevisi halaman yang belum pernah dibuat).
- Perbarui `approve/route.ts` dan `request-revision/route.ts` untuk memetakan `CONFLICT` ke HTTP `409`, serta `handlePageAction` di `DesignWorkspace.tsx` agar menampilkan `json.error?.message` di `actionError` saat `!res.ok`.

- [ ] **Step 5: Tambahkan row lock `FOR UPDATE` di `saveDesignPageTx` dan `designStale: false` di `completeTaskTx`**

- Di `saveDesignPageTx`, ganti query baca `designPages` menjadi `tx.execute(sql\`SELECT ... FROM design_pages WHERE project_id = ${params.projectId} AND key = ${params.pageKey} LIMIT 1 FOR UPDATE\`)` agar penentuan `nextVersion` dan insert `designPageVersions` aman dari race condition.
- Di `completeTaskTx` (`src/db/repositories/tasks-repo.ts`), tambahkan `designStale: false` pada `.set({...})`.

- [ ] **Step 6: Verifikasi penuh & commit**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: Semua PASS.

```bash
git add src/core/design-work-picker.ts src/db/repositories/design-pages-repo.ts src/app/api/designkit/projects/[id]/pages/[key]/approve/route.ts src/app/api/designkit/projects/[id]/pages/[key]/request-revision/route.ts src/components/design/DesignWorkspace.tsx src/db/repositories/tasks-repo.ts tests/unit/design-work-picker.test.ts tests/unit/design-page-lifecycle.test.ts
git commit -m "fix(designkit,tasks): resolve revising deadlock, enforce approval guards, and lock page versioning"
```

---

### Task 4: Pengerasan Keamanan CSS Sanitizer (AST `csstree`) & Escaping Fallback Export ZIP

**Files:**
- Modify: `src/design/sanitize.ts:179-246`
- Modify: `src/design/export.ts:1-86`
- Test: `tests/unit/design-sanitize.test.ts`, `tests/unit/design-export.test.ts`

**Interfaces:**
- Consumes: `csstree` (`parse`, `walk`, `generate`), `isSafeDataUri`.
- Produces:
  - `sanitizeCssText(rawCss: string, counts: Map<string, number>): string` berbasis AST `csstree` (tanpa mengandalkan regex praparsing untuk keamanan).
  - `sanitizeInlineStyle(rawStyle: string, counts: Map<string, number>): string` berbasis `csstree.parse(rawStyle, { context: "declarationList" })`.
  - `escapeHtml(input: string): string` di `src/design/export.ts` untuk fallback halaman tanpa HTML.

- [ ] **Step 1: Tambahkan failing tests vektor obfuscation CSS & HTML injection pada fallback export**

Di `tests/unit/design-sanitize.test.ts`, tambahkan kasus uji:
- `<style>@\69mport "https://evil.com/x.css"; .a { background: url(/*comment*/https://evil.com/a.png); color: var(--vk-color-text); }</style>`: output tidak mengandung `@import` maupun `https://evil.com`.
- `<style>.b { background: url("data:text/html,<script>alert(1)</script>"); }</style>`: `data:text/html` dibuang (hanya `data:image/*` via `isSafeDataUri` yang diizinkan).
- `<div style="background: url(/*x*/https://evil.com/t.png); width: expression(alert(1)); color: red">`: URL eksternal & `expression` dibuang; `color: red` tetap aman.

Di `tests/unit/design-export.test.ts`, tambahkan kasus uji:
- `buildDesignExportZip` dengan halaman `html: null`, `title: 'Kasir <img src=x onerror=alert(1)>'`, `purpose: 'A & B "quoted"'`: output `pages/<key>.html` meng-escape `<img` menjadi `&lt;img` dan `&` menjadi `&amp;`.

- [ ] **Step 2: Jalankan test untuk memastikan gagal**

Run: `pnpm vitest run tests/unit/design-sanitize.test.ts tests/unit/design-export.test.ts`
Expected: FAIL pada kasus obfuscation CSS, `data:text/html`, dan fallback export unescaped.

- [ ] **Step 3: Refactor `sanitizeCssText` & `sanitizeInlineStyle` menggunakan AST `csstree`**

Implementasi di `src/design/sanitize.ts`:
- Parse stylesheet (`csstree.parse(rawCss, { parseAtrulePrelude: true })`) atau `declarationList` untuk inline style.
- Gunakan `csstree.walk` dengan callback `(node, item, list)`:
  - Hapus `Atrule` dengan `node.name.toLowerCase() === "import"` → `recordRemoval(counts, "@import")`.
  - Hapus `Declaration` dengan `node.property.toLowerCase() === "behavior"` atau `-moz-binding` → `recordRemoval(counts, "behavior")`.
  - Hapus `Function` dengan `node.name.toLowerCase() === "expression"` (ganti/hapus deklarasi) → `recordRemoval(counts, "expression()")`.
  - Untuk setiap node `Url` (dan `Function` bernama `url`): cek nilai URL sudah ter-unquote oleh `csstree`; jika `!isSafeDataUri(urlValue)`, hapus atau ganti dengan `Identifier("none")` dan catat `recordRemoval(counts, "external-url")`.
- Jika `csstree.parse` melempar error (CSS rusak total), kembalikan string kosong `""` + catat `recordRemoval(counts, "invalid-css")` (fail-closed, bukan return `rawCss`).

- [ ] **Step 4: Tambahkan `escapeHtml` pada `buildDesignExportZip` (`src/design/export.ts`)**

Escape `&`, `<`, `>`, `"`, `'` pada `page.title` dan `page.purpose` saat `page.html === null`.

- [ ] **Step 5: Verifikasi penuh & commit**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: Semua PASS.

```bash
git add src/design/sanitize.ts src/design/export.ts tests/unit/design-sanitize.test.ts tests/unit/design-export.test.ts
git commit -m "fix(security): sanitize CSS via css-tree AST and escape export HTML fallback"
```

---

### Task 5: Optimasi Performa Query (`listUserDesignProjects`, `get_project_status`) & Perbaikan Event Polling Tail

**Files:**
- Modify: `src/db/repositories/design-projects-repo.ts:88-105`
- Modify: `src/mcp/tools/get-project-status.ts:52-119`
- Modify: `src/db/repositories/events-repo.ts:29-55`
- Modify: `src/app/api/app/projects/[id]/events/route.ts:26-36`
- Modify: `src/hooks/useProjectEvents.ts:13-79`
- Test: `tests/unit/design-projects-batch.test.ts` (Create), `tests/unit/events-tail.test.ts` (Create)

**Interfaces:**
- Consumes: `inArray`, `max`, `listTasksForProject`, `MAX_RETRYABLE_ATTEMPTS`.
- Produces:
  - `listUserDesignProjects(userId)`: tetap mengembalikan bentuk array yang identik dengan sekarang (urutan `updatedAt DESC`), namun hanya menjalankan 4 batch query (1 `projects` + 4 paralel `inArray`: `designProjects`, `designPages`, `designComments`, `prdSections`).
  - `getLatestEventId(userId: string, projectId: string): Promise<number>` di `src/db/repositories/events-repo.ts`.
  - Response `GET /api/app/projects/:id/events`: menambahkan field `latestEventId: number`; ketika query `tail=1` (dipakai pada poll inisialisasi klien), server tidak mengembalikan 100 event lama melainkan `events: []` + `latestEventId` terbaru.

- [ ] **Step 1: Tulis failing tests untuk batch query, konsistensi `tasksWaitingDesign`, dan polling `tail=1`**

- `tests/unit/design-projects-batch.test.ts`: verifikasi `listUserDesignProjects` memanggil query konstan (tidak bertambah linear terhadap jumlah project) dan menyusun `prdComplete`, `counts`, dan `openComments` akurat untuk 3 project sekaligus.
- `tests/unit/events-tail.test.ts`: verifikasi `GET /api/app/projects/:id/events?tail=1` mengembalikan `latestEventId` (mis. `250`) dan `events: []` sehingga klien langsung mulai menyimak dari `after=250`.

- [ ] **Step 2: Jalankan test untuk memastikan gagal**

Run: `pnpm vitest run tests/unit/design-projects-batch.test.ts tests/unit/events-tail.test.ts`
Expected: FAIL.

- [ ] **Step 3: Refactor `listUserDesignProjects` ke batch query (`src/db/repositories/design-projects-repo.ts`)**

Ambil semua `userProjects`, jika kosong langsung `return []`. Lalu jalankan 1 `Promise.all` berisi 4 query `inArray(projectIds)` untuk `designProjects`, `designPages`, agregasi `openComments` per `pageId`, dan `prdSections` (`projectId`, `section`), kemudian rakit di memori dengan `Map`.

- [ ] **Step 4: Hapus query `tasks` redundan di `getProjectStatusTool` (`src/mcp/tools/get-project-status.ts`)**

Hapus pemanggilan `getTaskCountsMap` dan `listTaskFeatureKeys` dari `Promise.all`. Gunakan `tasksList.counts` dan `[...new Set(allTasks.map(t => t.featureKey))]`. Sekalian selaraskan filter `tasksWaitingDesign` agar juga menghitung task `failed` yang `retryable && attempts < MAX_RETRYABLE_ATTEMPTS` (konsisten dengan `task-picker.ts`).

- [ ] **Step 5: Implementasikan `getLatestEventId` + `tail=1` pada endpoint events & `useProjectEvents.ts`**

- Di `events-repo.ts`, tambahkan `getLatestEventId(userId, projectId)` memakai `max(events.id)`.
- Di `events/route.ts`, jika `url.searchParams.get("tail") === "1"`, panggil `getLatestEventId` dan balas `{ stage, answersSubmittedAt, latestEventId, events: [] }`. Jika bukan `tail=1`, tetap balas `events` setelah `afterId` plus `latestEventId: events.at(-1)?.id ?? afterId`.
- Di `useProjectEvents.ts`, pada request pertama (`!initializedRef.current`), panggil `?tail=1` dan set `lastIdRef.current = data.latestEventId`. Request berikutnya memakai `?after=${lastIdRef.current}`.

- [ ] **Step 6: Verifikasi penuh & commit**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: Semua PASS.

```bash
git add src/db/repositories/design-projects-repo.ts src/mcp/tools/get-project-status.ts src/db/repositories/events-repo.ts src/app/api/app/projects/[id]/events/route.ts src/hooks/useProjectEvents.ts tests/unit/design-projects-batch.test.ts tests/unit/events-tail.test.ts
git commit -m "perf(db,events): eliminate N+1 design project queries, redundant task queries, and event replay burst"
```

---

### Task 6: Penyambungan Instruksi MCP DesignKit ↔ VibeKit (`get_project_status` & `prdReadyForTasksSteps`)

**Files:**
- Modify: `src/mcp/instructions/types.ts:1-31`
- Modify: `src/mcp/instructions/id.ts:31-45`
- Modify: `src/mcp/instructions/en.ts:31-45`
- Modify: `src/mcp/instructions/index.ts:89-172`
- Modify: `src/mcp/tools/get-project-status.ts:153-170`
- Test: `tests/unit/mcp-instructions.test.ts`

**Interfaces:**
- Consumes: `designInfo`, `tasksWaitingDesign`, `tasksDesignChanged` dari `getProjectStatusTool`.
- Produces:
  - `getStatusNextSteps` menerima parameter opsional baru:
    - `design?: { status: string; approved_pages: number; total_pages: number } | null`
    - `tasksWaitingDesign?: number`
    - `tasksDesignChanged?: number`
    - `designUrl?: string`
  - `InstructionPack` menambah `prdCompleteDesignChoiceSteps(prdUrl, designUrl)` dan `designChangedNextSteps(count, projectId, designUrl)` (di `id.ts` & `en.ts`).
  - `prdReadyForTasksSteps(hasDesign?: boolean)` menyertakan panduan potongan vertikal (UI contoh -> API -> hubungkan UI ke API) serta pengisian `design_page_key` & panggilan `get_task_design` ketika desain tersedia.

- [ ] **Step 1: Tambahkan failing tests di `tests/unit/mcp-instructions.test.ts`**

Assertions wajib (untuk `id` dan `en`):
- `stage: "prd"`, `prdMissing: []`, `prdApproved: false`, `design: null`: langkah menyarankan menanyakan ke user apakah ingin desain dulu di DesignKit (`/designkit/p/...`) atau langsung ke Kanban Task.
- `tasksDesignChanged: 2`: `getStatusNextSteps` mengarahkan agent mengecek task bertanda `"Desain berubah"` (`list_tasks`, `get_task_design`) dan membuat/memperbarui task UI.
- `stage: "prd"`, `prdMissing: []`, `prdApproved: true`, `design: { status: "done", ... }`: `prdReadyForTasksSteps` menyebutkan `design_page_key`, `get_task_design`, dan urutan potongan vertikal per fitur.

- [ ] **Step 2: Jalankan test untuk memastikan gagal**

Run: `pnpm vitest run tests/unit/mcp-instructions.test.ts`
Expected: FAIL.

- [ ] **Step 3: Perbarui `types.ts`, `id.ts`, `en.ts`, `index.ts`, dan `get-project-status.ts`**

Teruskan `design: designInfo`, `tasksWaitingDesign`, `tasksDesignChanged`, dan `designUrl: \`${ctx.appBaseUrl}/designkit/p/${project.id}\`` dari `get-project-status.ts` ke `getStatusNextSteps`. Pastikan prioritas arahan: (1) `syncState.needsSync`, (2) `tasksDesignChanged > 0` pada tahap `tasks`/`implementation`/`done`, (3) alur normal tiap `stage` termasuk tawaran DesignKit saat PRD lengkap & `design === null`.

- [ ] **Step 4: Verifikasi penuh & commit**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: Semua PASS.

```bash
git add src/mcp/instructions/types.ts src/mcp/instructions/id.ts src/mcp/instructions/en.ts src/mcp/instructions/index.ts src/mcp/tools/get-project-status.ts tests/unit/mcp-instructions.test.ts
git commit -m "feat(mcp): wire DesignKit guidance, design_stale alerts, and vertical-slice task instructions"
```

---

### Task 7: Integrasi UI DesignKit pada Kanban VibeKit (antislop `during`)

**Design Read (antislop):** Reading this as: developer & vibecoder Kanban dashboard untuk pengguna VibeKit, dalam bahasa visual utilitas bersih gelap/terang berbasis design tokens `globals.css`, dial `ENERGY 1 / RHYTHM 2 / MOTION 1`.

**Files:**
- Modify: `src/app/app/p/[id]/tasks/page.tsx:26-71`
- Modify: `src/components/kanban/TaskCard.tsx:10-125`
- Modify: `src/components/kanban/TaskDetailDrawer.tsx:12-203`
- Modify: `src/components/kanban/KanbanBoard.tsx:32-120`
- Test: `tests/unit/kanban-design-badges.test.ts` (Create)

**Interfaces:**
- Consumes: `getDesignProjectSummaryForUser` (`src/db/repositories/design-projects-repo.ts`).
- Produces:
  - `KanbanTaskItem` menambah `designPageKey?: string | null`, `designVersion?: number | null`, `designStale?: boolean`.
  - `KanbanBoardProps` menambah `designSummary?: { status: string; approvedPages: number; totalPages: number } | null`.
  - Helper murni `deriveKanbanDesignBanner(designSummary, tasks)` (bisa di `src/lib/agent-progress.ts`) agar mudah diuji unit.

- [ ] **Step 1: Tulis failing unit test untuk `deriveKanbanDesignBanner`**

Di `tests/unit/kanban-design-badges.test.ts`:
- Jika `designSummary === null` dan ada task: tidak memblokir, kembalikan `null` atau saran opsional ringkas.
- Jika `designSummary.status !== "done"` (`approvedPages < totalPages`): kembalikan banner informatif dengan hitungan halaman disetujui dan link `/designkit/p/${projectId}`.
- Jika ada task dengan `designStale: true`: kembalikan peringatan jumlah task yang desainnya berubah.

- [ ] **Step 2: Jalankan test untuk memastikan gagal**

Run: `pnpm vitest run tests/unit/kanban-design-badges.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implementasikan `deriveKanbanDesignBanner` & sambungkan data di `tasks/page.tsx`**

Ambil `getDesignProjectSummaryForUser(session.user.id, id)` secara paralel di `src/app/app/p/[id]/tasks/page.tsx`, sertakan `designPageKey`, `designVersion`, dan `designStale` dalam `serializedTasks`, lalu kirim `designSummary` ke `KanbanBoard`.

- [ ] **Step 4: Perbarui `TaskCard.tsx`, `TaskDetailDrawer.tsx`, dan `KanbanBoard.tsx` sesuai antislop**

- Di `TaskCard.tsx`: bila `task.designPageKey` ada, tampilkan lencana fungsional `UI: ${task.designPageKey}` (R-09: fungsi status/tautan nyata, bukan dekorasi). Bila `task.designStale` true, tampilkan lencana peringatan dengan ikon `AlertTriangle` (`aria-hidden="true"`) + teks `Desain berubah` (bukan warna saja, kontras ≥ 4.5:1 di light & dark mode).
- Di `TaskDetailDrawer.tsx`: tampilkan seksi **Tautan Desain** berisi nama `designPageKey`, `v${designVersion ?? 0}`, peringatan `Desain berubah` bila `designStale`, dan tautan `<Link href={`/designkit/p/${projectId}`}>Buka di DesignKit</Link>` (`min-h-[44px]` pada mobile jika tombol aksi, tanpa em dash).
- Di `KanbanBoard.tsx`: tampilkan banner informatif non-blocking di atas papan bila `deriveKanbanDesignBanner` mengembalikan pesan, dengan tombol `<Link>` ke `/designkit/p/${projectId}`.

- [ ] **Step 5: Verifikasi kontras warna, unit test, typecheck, lint, & commit**

Jalankan `check_contrast` (MCP `antislop-contrast`) untuk setiap pasangan warna teks/latar baru di light & dark mode.
Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: Semua PASS.

```bash
git add src/lib/agent-progress.ts src/app/app/p/[id]/tasks/page.tsx src/components/kanban/TaskCard.tsx src/components/kanban/TaskDetailDrawer.tsx src/components/kanban/KanbanBoard.tsx tests/unit/kanban-design-badges.test.ts
git commit -m "feat(kanban): display DesignKit page badges, stale warnings, and status banner"
```

---

### Task 8: Canvas DesignKit Focus Mode, Riwayat Versi, Detail Lint, & Pin Komentar (antislop `during`)

**Design Read (antislop):** Reading this as: interactive design review workspace untuk pengguna DesignKit, bahasa visual studio review gelap/terang berbasis `globals.css`, dial `ENERGY 1 / RHYTHM 2 / MOTION 1`.

**Files:**
- Create: `src/components/design/PageFocusModal.tsx`
- Modify: `src/components/design/PageFrame.tsx:30-216`
- Modify: `src/components/design/DesignWorkspace.tsx:40-338`
- Modify: `src/components/design/CommentSidebar.tsx:10-234`
- Modify: `src/app/designkit/p/[id]/page.tsx:131-151`
- Test: `tests/unit/design-focus-helpers.test.ts` (Create)

**Interfaces:**
- Consumes: `GET /api/designkit/projects/[id]/pages/[key]?version=<n>`, `POST .../approve`, `POST .../request-revision`, `DesignCommentViewItem` (tambah `rect: { x: number; y: number; width: number; height: number }`).
- Produces:
  - `PageFocusModal`: modal `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, tutup via tombol `Tutup` (`aria-label`) atau tombol `Escape`, memuat riwayat versi dari API dengan state **loading**, **empty**, dan **error** eksplisit (R-27), menampilkan preview frame besar, daftar detail `lint.warnings` & `lint.info` (`rule`, `message`, `hint`), dan aksi `Setujui` / `Minta revisi` dengan umpan balik error `409`.
  - `PageFrame`: menerima `comments` halaman tersebut dan merender pin komentar bernomor di posisi ter-skala (`rect.x * scale`, `rect.y * scale`, di-clamp ke batas frame) sebagai `<button type="button">` aksesibel (`min 24px` visual dengan hit area nyaman & `aria-label`) yang memfokuskan komentar tersebut di `CommentSidebar`.

- [ ] **Step 1: Tulis failing unit test untuk helper proyeksi pin komentar & filter versi**

Buat `tests/unit/design-focus-helpers.test.ts` yang menguji:
- `computeScaledPinPosition(rect, scale, maxWidth, maxHeight)`: memetakan koordinat elemen ke posisi pin ter-clamp agar tidak keluar dari kontainer frame.
- `summarizeLintIssues(lint)`: memisahkan `errors`, `warnings`, `info` dengan aman saat `lint === null`.

- [ ] **Step 2: Jalankan test untuk memastikan gagal**

Run: `pnpm vitest run tests/unit/design-focus-helpers.test.ts`
Expected: FAIL.

- [ ] **Step 3: Teruskan `rect` komentar dari `src/app/designkit/p/[id]/page.tsx` dan tambahkan highlight `activeCommentId` di `CommentSidebar.tsx`**

- Sertakan `rect: c.rect` di mapping `comments` pada `src/app/designkit/p/[id]/page.tsx`.
- Tambahkan `activeCommentId?: string | null` dan `onSelectComment?: (id: string) => void` di `CommentSidebar.tsx`; sorot kartu komentar aktif dengan border accent + label teks (bukan warna saja).

- [ ] **Step 4: Implementasikan pin komentar di `PageFrame.tsx` dan `PageFocusModal.tsx`, lalu sambungkan di `DesignWorkspace.tsx`**

- Di `PageFrame.tsx`: overlay pin komentar `open` di atas frame (saat `inView && renderedSrcDoc`) menggunakan `<button type="button">` dengan `aria-label="Komentar #N pada <tag>"` dan indikator fokus `:focus-visible`. Klik judul halaman atau tombol `Perbesar` memanggil `onFocus(page.key)`.
- Buat `src/components/design/PageFocusModal.tsx`:
  - Tangani `keydown` `Escape` untuk menutup modal dan kembalikan fokus ke pemicu.
  - Fetch `GET /api/designkit/projects/${projectId}/pages/${page.key}` saat dibuka (dan saat memilih versi lama) untuk menampilkan daftar versi (`v1`, `v2`, ...) beserta `summary`, detail `lint.warnings` (`rule`, `message`, `hint`), serta state loading/empty/error jelas.
  - Responsif pada layar mobile (`< 768px` stack vertikal penuh tanpa horizontal scroll) hingga desktop (preview kiri + panel info/lint/versi kanan).
  - Tanpa em dash (`—`) di seluruh teks UI baru.
- Di `DesignWorkspace.tsx`: simpan state `focusedPageKey: string | null` dan `activeCommentId: string | null`; ganti `onFocus={() => setTab("canvas")}` menjadi `onFocus={(key) => setFocusedPageKey(key)}` dan render `<PageFocusModal />` saat `focusedPageKey !== null`.

- [ ] **Step 5: Verifikasi kontras, Delivery Gate antislop, typecheck, lint, test, & commit**

Jalankan `check_contrast` (MCP `antislop-contrast`) untuk pin komentar, modal focus, dan badge lint di light & dark mode.
Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: Semua PASS.

```bash
git add src/components/design/PageFocusModal.tsx src/components/design/PageFrame.tsx src/components/design/DesignWorkspace.tsx src/components/design/CommentSidebar.tsx src/app/designkit/p/[id]/page.tsx tests/unit/design-focus-helpers.test.ts
git commit -m "feat(designkit): add page focus modal with version history, lint details, and frame comment pins"
```

---

### Task 9: Perluasan End-to-End Smoke Test `scripts/smoke-design.ts`

**Files:**
- Modify: `scripts/smoke-design.ts:1-95`

**Interfaces:**
- Consumes: Endpoint `/api/designkit/mcp`, `/api/mcp`, dan API dashboard `/api/designkit/projects/:id/*` (saat `--cookie` & `--project-id` disediakan).
- Produces: Skrip smoke test dua mode:
  1. Mode cepat (`--url`, `--token`): uji `401`, `tools/list` kedua server, dan (opsional `--vibekit-only-token`) uji isolasi scope `403`.
  2. Mode E2E penuh (bila `--project-id` & `--cookie` diberikan): start design → `get_design_context` → `save_design_plan` → approve plan → `get_next_design_work` (`draft`) → `save_design_page` → buat komentar → `get_next_design_work` (`revise`) → `save_design_page` + `resolve_design_comment` → approve halaman → verifikasi `get_task_design` & gating `waiting_design` pada `get_next_task`.

- [ ] **Step 1: Perbarui `scripts/smoke-design.ts` dengan langkah E2E penuh + cek scope `403`**

Pastikan semua argumen CLI didokumentasikan pada pesan usage dan tiap tahap mencetak `[PASS]` yang jelas serta gagal cepat dengan `assert`.

- [ ] **Step 2: Verifikasi typecheck & lint pada skrip**

Run: `pnpm typecheck && pnpm lint`
Expected: Exit code 0 tanpa error pada `scripts/smoke-design.ts`.

- [ ] **Step 3: Commit**

```bash
git add scripts/smoke-design.ts
git commit -m "test(designkit): expand smoke-design script with full E2E MCP and gating checks"
```

---

### Task 10: Pembaruan Dokumentasi Domain (`GLOSSARY.md`, `ADR 0003`, `README.md`, `DECISIONS.md`) & Verifikasi Build Produksi

**Files:**
- Modify: `GLOSSARY.md`
- Create: `docs/adr/0003-designkit-additive-dual-mcp.md`
- Modify: `README.md`
- Modify: `DECISIONS.md`

**Interfaces:**
- Consumes: Seluruh perubahan Task 2–9.
- Produces: Dokumentasi proyek mutakhir sesuai aturan Domain Modeling & Writing for Agents (`GLOSSARY.md`, `docs/adr/`, `README.md`, `DECISIONS.md`).

- [ ] **Step 1: Perbarui `GLOSSARY.md`**

Tambahkan definisi istilah domain DesignKit beserta lokasi kodenya: `DesignPlatform`, `DesignFoundation`, `DesignPage`, `DesignLintResult`, `TokenScope`, `DesignSyncStale`.

- [ ] **Step 2: Buat `docs/adr/0003-designkit-additive-dual-mcp.md`**

Catat konteks, keputusan arsitektur (produk aditif `/designkit/*`, server MCP terpisah `/api/designkit/mcp`, multi-scope Bearer token, isolasi sandbox iframe + CSP nonce + AST sanitizer, handoff task UI via `design_page_key` & `design_stale`), dan konsekuensinya.

- [ ] **Step 3: Mutakhirkan `README.md` & `DECISIONS.md`**

- Tambahkan langkah `pnpm tsx scripts/seed-foundations.ts`, endpoint `POST /api/designkit/mcp`, dan perintah `scripts/smoke-design.ts` di `README.md`.
- Catat poin keputusan perbaikan (P0–P1: AST CSS sanitizer, `FOR UPDATE` page versioning, `tail=1` event polling, strict approval guards) di `DECISIONS.md`.

- [ ] **Step 4: Jalankan gerbang verifikasi produksi akhir + antislop Delivery Gate**

Run: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`
Expected: Seluruh pemeriksaan dan production build lulus tanpa error.

- [ ] **Step 5: Commit dokumentasi & tinjau kebersihan riwayat git**

```bash
git add GLOSSARY.md docs/adr/0003-designkit-additive-dual-mcp.md README.md DECISIONS.md
git commit -m "docs(designkit): update glossary, README, DECISIONS, and add ADR 0003"
```

---

## Strategi Pemecahan Commit untuk Working Tree DesignKit Sebelumnya

Karena implementasi awal DesignKit (D0–D10) saat ini masih berada sebagai perubahan *uncommitted* di working tree, sebelum menjalankan Task 2 disarankan menata commit dasar DesignKit terlebih dahulu agar git history tetap rapi dan atomik:
1. `feat(designkit-db): add additive schema, migration 0009, token scopes, and repositories`
2. `feat(designkit-engine): add HTML/CSS sanitizer, linter L01-L21, CSP renderer, and ZIP export`
3. `feat(designkit-mcp): add /api/designkit/mcp server, tools, resources, and VibeKit design handoff tools`
4. `feat(designkit-ui): add /designkit workspace, setup, canvas, comments, and connect guide`
5. `test(designkit): add unit and integration tests for DesignKit engine, state, and MCP auth`

Baru setelah baseline working tree tersebut tersimpan rapi, setiap Task 2–10 di atas dijalankan dan di-commit satu per satu secara bersih.
