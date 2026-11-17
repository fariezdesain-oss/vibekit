# ADR 0002: Human-in-the-Loop Approval Gates pada Alur MCP & Dashboard

## Status
Accepted

## Konteks
Sebelumnya hanya tahap Pertanyaan (`answersSubmittedAt`) yang menjeda progres AI agent MCP. Setelah `save_structure`, `save_prd_section` ke-7, dan `create_tasks`, agent langsung diarahkan lanjut ke tahap berikutnya tanpa memberi kesempatan pengguna memeriksa hasil peta fitur, dokumen PRD, atau papan Kanban sebelum eksekusi kode dimulai.

## Keputusan
1. Menambahkan 3 kolom timestamp persetujuan pada tabel `projects` (`drizzle/0008_lethal_spirit.sql`): `structure_approved_at`, `prd_approved_at`, dan `execution_approved_at`.
2. `replaceProjectStructureTx` mempertahankan `stage = "structure"` saat `save_structure` dipanggil sampai pengguna mengklik tombol `Lanjut ke PRD`.
3. Menambahkan endpoint `POST /api/app/projects/[id]/approve` untuk mencatat konfirmasi pengguna (`"structure" | "prd" | "execution"`) beserta event audit atomik (`structure.approved`, `prd.approved`, `tasks.execution_approved`).
4. Menegakkan hard gate (`FORBIDDEN_STAGE`) di `assertAllowedStageForTool` (`src/core/state-machine.ts`) untuk `save_prd_section`, `create_tasks`, dan `get_next_task`, serta memperbarui panduan `LANGKAH_BERIKUTNYA` di `src/mcp/instructions/*`.
5. Menyediakan tombol `Kerjakan Agent` pada papan Kanban (`KanbanBoard.tsx`) dan prompt cepat salin-tempel setelah persetujuan diklik, sehingga agent baru memulai loop `get_next_task -> complete_task` sampai `all_done` setelah dikonfirmasi pengguna.

## Konsekuensi
- Pengguna memegang kendali peninjauan di setiap peralihan tahap (Pertanyaan -> Struktur -> PRD -> Kanban Task -> Eksekusi).
- Project lama yang sudah berada di stage `prd`/`tasks`/`implementation` tetap kompatibel lewat pemeriksaan `stageAtLeast`.
