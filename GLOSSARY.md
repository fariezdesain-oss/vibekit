# Glossary Istilah Domain VibeKit

| Istilah | Definisi | Lokasi Kode |
|---|---|---|
| **TargetPlatform** | Target aplikasi yang ingin dibangun pengguna: `"web"` (Website), `"desktop"` (Desktop App), atau `"mobile"` (Mobile). Pengguna dapat memilih satu atau kombinasi (*mix*) lebih dari satu platform. | `src/core/templates.ts`, `src/db/schema.ts` |
| **StorageMode** | Preferensi penyimpanan database project: `"local"` (offline-first / di perangkat seperti SQLite atau IndexedDB) atau `"non_local"` (cloud / server terpusat seperti PostgreSQL atau Supabase). | `src/core/templates.ts`, `src/db/schema.ts` |
| **TemplateStorageSupport** | Dukungan penyimpanan pada sebuah starter template: `"local"`, `"non_local"`, atau `"both"` (mendukung lokal dengan opsi sinkronisasi cloud). | `src/core/templates.ts`, `src/db/repositories/templates-repo.ts` |
| **StarterTemplateItem** | Definisi template repositori awal beserta stack teknis (`platforms`, `storage`, `items`) yang otomatis difilter mengikuti preferensi project. | `src/db/repositories/templates-repo.ts` |
| **AgentWaitStatus** | Status indikator progres tahap AI/MCP di UI (`"loading"`, `"completed"`, `"blocked"`). | `src/lib/agent-progress.ts` |
| **ProjectApprovalGate** | Gerbang konfirmasi pengguna sebelum MCP melanjutkan tahap berikutnya: `"structure"` (`Lanjut ke PRD`), `"prd"` (`Buka Kanban Task`), dan `"execution"` (`Kerjakan Agent`). | `src/lib/schemas/project.ts`, `src/core/state-machine.ts` |
