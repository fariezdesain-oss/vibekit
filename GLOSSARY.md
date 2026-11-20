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
| **DesignFoundation** | Paket palet warna, tipografi, swatch, & aturan merek (19 Brand Foundations + 6 Klasik) yang menjadi lapisan dasar variabel CSS `--vk-*`. | `src/design/foundations/catalog.ts`, `src/db/schema.ts` |
| **DesignUiStyle** | Satu dari 34 gaya UI/UX resmi DesignKit (dari `1. Minimalism` hingga `34. Generative / AI-Adaptive UI`) berisi ciri visual, resep CSS, anti-pattern, dan kontrak tombol interaktif yang dipadukan bersama Foundation. | `src/design/styles/catalog.ts`, `src/design/tokens.ts` |
| **DesignPage** | Entitas rencana & HTML halaman desain di DesignKit dengan state machine `planned -> drafted -> revising <-> drafted -> approved` dan riwayat maksimal 5 versi (`MAX_PAGE_VERSIONS`). | `src/db/schema.ts`, `src/db/repositories/design-pages-repo.ts` |
| **DesignLintResult** | Hasil validasi otomatis halaman DesignKit (`errors`, `warnings`, `info`) mencakup aturan `L01`–`L21` (ukuran, teks minimal, heading, placeholder, token CSS, a11y, kontras, sanitizer). | `src/design/lint.ts`, `src/db/schema.ts` |
| **TokenScope** | Cakupan izin Bearer API token: `"vibekit"` (`/api/mcp`) dan/atau `"designkit"` (`/api/designkit/mcp`), dengan pelacakan `last_used_by_scope`. | `src/lib/schemas/token.ts`, `src/db/repositories/tokens-repo.ts` |
| **DesignSyncStale** | Penanda `tasks.design_stale` ketika halaman DesignKit direvisi ke versi lebih baru setelah task UI tertaut sudah berstatus `in_progress` atau `done`. | `src/db/schema.ts`, `src/db/repositories/design-pages-repo.ts`, `src/db/repositories/tasks-repo.ts` |
| **CanvasTool** | Mode alat aktif pada Canvas DesignKit ala Google Stitch: `"select"` (`V`), `"comment"` (`C`, sorot area + komen), dan `"prototype"` (`P`, uji alur antarlayar); seluruh mode mendukung drag-geser dan scroll kanvas. | `src/design/canvas-flow.ts`, `src/components/design/CanvasToolbar.tsx` |
| **FlowEdge** | Metadata tautan navigasi antar-Frame di Canvas DesignKit yang diekstrak dari `data-vk-target` tombol/tautan HTML. | `src/design/canvas-flow.ts` |
| **CanvasPromptBar** | Bilah instruksi melayang di tengah bawah Canvas untuk menulis revisi per area/layar atau menyalin prompt siap tempel ke agent MCP eksternal. | `src/components/design/CanvasPromptBar.tsx` |
