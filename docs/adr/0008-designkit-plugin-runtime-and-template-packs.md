# ADR 0008: Runtime Plugin Interaktif, Media Asset (`vk-asset://`), Template Pack, dan Open Sandbox Mode Bebas

- **Status:** Disetujui & Diimplementasikan
- **Tanggal:** 2026-12-07

## Konteks

Mode Gaya Bebas (`ui_style = "custom"`) pada DesignKit memungkinkan pengguna merancang tampilan bebas dari resep 6 Gaya Resmi. Namun sebelumnya, Mode Bebas tetap terbatas pada pratinjau HTML/CSS murni tanpa script interaktif khusus, tanpa penyimpanan media terdedikasi (`vk-asset://`), tanpa pustaka Template Pack yang dapat diimpor/ekspor, dan tanpa jalur eksekusi komponen React/Three.js ESM eksternal.

Pada saat yang sama, setiap perluasan tetap harus mematuhi batas arsitektur VibeKit (`src/core/*`, `src/design/*`, `src/db/*`, `src/mcp/*`, `src/app/*`), aturan **Anti-Slop + Impeccable** secara permanen, serta isolasi keamanan iframe sandbox (`sandbox="allow-scripts"` tanpa `allow-same-origin` dan CSP ketat tanpa `'unsafe-eval'`).

## Keputusan Arsitektur

1. **Fase 1 — Curated Plugin Runtime (`src/design/plugins/`)**:
   - Menyediakan 5 plugin interaktif kurasi untuk Mode Bebas (`carousel` berbasis Embla Carousel, `portfolio`, `scrollytelling`, `charts`, dan `bento-effects`) dengan pendaftaran di `src/design/plugins/registry.ts` serta penyimpanan ID terpilih pada `tokens_override.enabledPlugins`.
   - Membuild bundle browser mandiri via `esbuild` (`scripts/build-design-plugins.mjs`) ke `public/vk-plugins/<id>.js` yang disuntikkan via nonce CSP ke iframe Fokus, Prototype Viewer, dan ZIP ekspor tanpa membuka `<script>` arbitrer pada HTML halaman.
   - Mendaftarkan paket npm produksi terkait (`collectPluginProductionPackages`) ke handoff `get_task_design` dan `DESIGN.md`.

2. **Fase 2 — Media Asset Manager (`vk-asset://`, Migrasi `0023`)**:
   - Menambahkan tabel PostgreSQL `design_media_assets` untuk menyimpan aset PNG/JPEG/WebP tervalidasi *magic-bytes* (maks `512 KB`/file, maks `12` aset/proyek) beserta dimensi otomatis.
   - Memperluas sanitizer (`src/design/sanitize.ts`) agar menerima URI `vk-asset://<slug>` aman dan menyelesaikannya ke `data:` URI pada pratinjau kanvas/Fokus serta menyalinnya menjadi file fisik `assets/<slug>.<ext>` pada ekspor ZIP (`pages/*.html` memakai jalur relatif `../assets/...`).

3. **Fase 3 — Template Pack Library & JSON Importer (Migrasi `0024`)**:
   - Menyediakan 6 Starter Pack siap pakai (`src/design/templates/catalog.ts`), tabel PostgreSQL `design_template_packs` per akun pengguna (`maks 24 pack`), serta validasi & sanitasi `sharedCss` pada impor/ekspor JSON (`src/design/templates/packs.ts`).

4. **Fase 4 — Opt-In Open Sandbox Mode (`open_sandbox`, Migrasi `0025`)**:
   - Menambahkan kolom nullable `sandbox_code` pada `design_pages` dan `design_page_versions` yang hanya aktif saat `ui_style = "custom"` dan `tokens_override.sandboxMode = "open_sandbox"`.
   - Menggunakan `sucrase` di server (`src/design/sandbox/open-sandbox.ts`) untuk mengompilasi TSX/JSX menjadi ES Module standar beserta pemeriksaan statis (blokir `document.cookie`, `window.top`, `eval`, `localStorage`, dan URL CDN di luar `esm.sh` & `cdn.jsdelivr.net`), disertai Import Map dan CSP ber-nonce tanpa `'unsafe-eval'`.
   - Grid Canvas multi-frame tetap menampilkan HTML snapshot cepat sementara Mode Fokus menyediakan toggle **Live Sandbox** vs **HTML Snapshot** di dalam `iframe sandbox="allow-scripts"`.

## Konsekuensi

- Mode Gaya Bebas berubah menjadi wadah modular yang mendukung komponen interaktif kaya, media nyata, preset ekspor-impor, hingga eksperimen React/Three.js ESM tanpa melemahkan batas keamanan iframe atau mengorbankan konsistensi *handoff* implementasi.
- Seluruh pipeline verifikasi (`pnpm build:design-plugins`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, dan `pnpm build`) mencakup integrasi plugin, sanitasi `vk-asset://`, Template Pack JSON, kompilator `sucrase` Open Sandbox, serta integritas migrasi `0023`–`0025`.
