# Glossary Istilah Domain VibeKit

| Istilah | Definisi | Lokasi Kode |
|---|---|---|
| **TargetPlatform** | Target aplikasi yang ingin dibangun pengguna: `"web"` (Website), `"desktop"` (Desktop App), atau `"mobile"` (Mobile). Pengguna dapat memilih satu atau kombinasi (*mix*) lebih dari satu platform. | `src/core/templates.ts`, `src/db/schema.ts` |
| **StorageMode** | Preferensi penyimpanan database project: `"local"` (offline-first / di perangkat seperti SQLite atau IndexedDB) atau `"non_local"` (cloud / server terpusat seperti PostgreSQL atau Supabase). | `src/core/templates.ts`, `src/db/schema.ts` |
| **TemplateStorageSupport** | Dukungan penyimpanan pada sebuah starter template: `"local"`, `"non_local"`, atau `"both"` (mendukung lokal dengan opsi sinkronisasi cloud). | `src/core/templates.ts`, `src/db/repositories/templates-repo.ts` |
| **StarterTemplateItem** | Definisi template repositori awal beserta stack teknis (`platforms`, `storage`, `items`) yang otomatis difilter mengikuti preferensi project. | `src/db/repositories/templates-repo.ts` |
| **AgentWaitStatus** | Status indikator progres tahap AI/MCP di UI (`"loading"`, `"completed"`, `"blocked"`). | `src/lib/agent-progress.ts` |
| **ProjectApprovalGate** | Gerbang konfirmasi pengguna sebelum MCP melanjutkan tahap berikutnya: `"structure"` (`Lanjut ke PRD`), `"prd"` (`Buka Kanban Task`), dan `"execution"` (`Kerjakan Agent`). | `src/lib/schemas/project.ts`, `src/core/state-machine.ts` |
| **DesignPlatform** | Target desain halaman di DesignKit: `"web"` (Desktop/Tablet/Ponsel responsif dari satu HTML) atau `"mobile"` (layar aplikasi ponsel). | `src/lib/schemas/design.ts`, `src/core/design-state.ts` |
| **DesignFoundation** | Paket token visual (`color`, `font`, `radius`, `space`, `shadow`, `text`) + aturan gaya `rules_md` yang disuntikkan ke variabel CSS `--vk-*` dan `DESIGN.md`. | `src/design/foundations/catalog.ts`, `src/db/schema.ts` |
| **DesignPage** | Entitas rencana & HTML halaman desain di DesignKit dengan state machine `planned -> drafted -> revising <-> drafted -> approved` dan riwayat maksimal 20 versi. | `src/db/schema.ts`, `src/db/repositories/design-pages-repo.ts` |
| **DesignLintResult** | Hasil validasi otomatis halaman DesignKit (`errors`, `warnings`, `info`) mencakup aturan `L01`–`L21` (ukuran, teks minimal, heading, placeholder, token CSS, a11y, kontras, sanitizer). | `src/design/lint.ts`, `src/db/schema.ts` |
| **TokenScope** | Cakupan izin Bearer API token: `"vibekit"` (`/api/mcp`) dan/atau `"designkit"` (`/api/designkit/mcp`), dengan pelacakan `last_used_by_scope`. | `src/lib/schemas/token.ts`, `src/db/repositories/tokens-repo.ts` |
| **DesignSyncStale** | Penanda `tasks.design_stale` ketika halaman DesignKit direvisi ke versi lebih baru setelah task UI tertaut sudah berstatus `in_progress` atau `done`. | `src/db/schema.ts`, `src/db/repositories/design-pages-repo.ts`, `src/db/repositories/tasks-repo.ts` |
