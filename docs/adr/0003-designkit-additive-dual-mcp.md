# ADR 0003: Penambahan Produk Aditif DesignKit dan Arsitektur Dual-MCP

## Status
Accepted

## Konteks
Setelah PRD 7 bagian dan struktur fitur selesai disusun di VibeKit, pengguna pemula sering kesulitan menerjemahkan spesifikasi teks menjadi antarmuka yang konsisten sebelum agent menulis kode implementasi. Diperlukan alur perancangan tampilan visual (HTML statis + token `DESIGN.md`) yang tetap menjaga prinsip zero-LLM-cost di server, kompatibel mundur penuh dengan project VibeKit yang sudah ada, dan tidak mencampur hak tulis antara dokumen desain dengan struktur/PRD/task.

## Keputusan
1. **Pemisahan Produk & Dual-MCP (`POST /api/mcp` vs `POST /api/designkit/mcp`)**:
   - Menambahkan route group `/designkit/*` (`/designkit`, `/designkit/p/[id]`, `/designkit/connect`), API `/api/designkit/*`, serta server MCP terpisah `POST /api/designkit/mcp` yang berbagi handler transport stateless + `HTTP 405` guard di `src/mcp/http-handler.ts`.
   - Menambahkan kolom `api_tokens.scopes` (`text[]`, default `['vibekit']`) dan `last_used_by_scope` (`jsonb`) agar satu token dapat memegang scope `vibekit`, `designkit`, atau keduanya, dengan isolasi HTTP `403 FORBIDDEN_SCOPE`.
2. **Isolasi Pratinjau & Sanitasi AST**:
   - Seluruh HTML halaman desain dibersihkan dengan allowlist `parse5` (`src/design/sanitize.ts`), CSS disanitasi langsung lewat AST `css-tree` (fail-closed, hanya mengizinkan `data:image/*` untuk URL `data:`), disuntikkan atribut `data-vk-id`, dan di-lint otomatis (`L01`–`L21` di `src/design/lint.ts`).
   - Pratinjau di canvas berjalan dalam `<iframe sandbox="allow-scripts">` tanpa `allow-same-origin` dan meta CSP ketat dengan `nonce` acak per render (`src/design/render.ts`).
3. **Sinkronisasi Task–Desain & Penguncian State**:
   - Task UI yang tertaut ke `design_page_key` ditahan (`waiting_design`) oleh `get_next_task` hingga halaman tersebut berstatus `approved`, lalu menerima `DESIGN.md`, variabel CSS `--vk-*`, dan HTML halaman.
   - Revisi halaman desain setelah task mulai dikerjakan menandai `tasks.design_stale = true` (`Desain berubah`), yang otomatis direset saat task diselesaikan ulang (`complete_task`).
   - Penomoran versi halaman di `saveDesignPageTx` dikunci dengan `SELECT ... FOR UPDATE`, `saveDesignPlanTx` mengunci rencana setelah halaman mulai dibuat, dan `startDesignProjectTx` memverifikasi kepemilikan project sebelum memeriksa kelengkapan PRD.

## Konsekuensi
- Token API lama tetap bekerja di `/api/mcp` tanpa migrasi manual karena default scope `{vibekit}`.
- Project tanpa DesignKit tetap dapat langsung membuat dan menjalankan seluruh task seperti biasa.
- Database perlu menjalankan migrasi `drizzle/0009_long_dormammu.sql` dan seed opsional `pnpm tsx scripts/seed-foundations.ts`.
