# ADR 0009: Kontrak Batasan Fitur 3 Sisi (`Constraints`, `Non-Goals`, dan `Out-of-Scope`)

- **Status:** Diterima
- **Tanggal:** 2026-12-08
- **Terkait:** `GLOSSARY.md`, `DECISIONS.md` (#41), `drizzle/0026_feature_constraints_and_task_out_of_scope.sql`

## Konteks

Sebelumnya, VibeKit memvalidasi apa yang **ingin dibangun** (`title`, `description`, `sub_features`, `acceptance_criteria`), tetapi belum memiliki kontrak terstruktur mengenai **aturan/batasan teknis atau bisnis (`constraints`)** dan **apa yang secara eksplisit tidak dibangun (`non_goals` / `out_of_scope`)**. Akibatnya, AI coding agent rentan membuat asumsi sepihak (*scope creep*, salah menebak batas keamanan/performa/bisnis) saat menyusun PRD maupun saat mengeksekusi task lewat `get_next_task`.

## Keputusan

1. **Skema Data & Migrasi (`0026_feature_constraints_and_task_out_of_scope.sql`):**
   - Menambahkan kolom `constraints` dan `non_goals` (`jsonb DEFAULT '[]'::jsonb NOT NULL`) pada tabel `features`.
   - Menambahkan kolom `out_of_scope` (`jsonb DEFAULT '[]'::jsonb NOT NULL`) pada tabel `tasks`.
2. **Pemisahan Ketegasan MCP vs Dashboard UI (`save_structure`):**
   - `saveStructureSchema` (dipakai MCP `save_structure`) mewajibkan minimal 1 butir `constraints` dan 1 butir `non_goals` untuk setiap fitur **Fase 1**; Fase 2-4 tetap dianjurkan dan opsional.
   - `dashboardStructureSchema` (dipakai UI Dashboard Mindmap) membiarkan `constraints` dan `non_goals` opsional (`default([])`) agar user manusia tetap cepat menyunting struktur.
3. **Inspeksi Non-Blocking di PRD (`save_prd_section` & `PrdViewer`):**
   - `inspectPrdBoundaries` (`src/core/prd-boundaries.ts`) memeriksa apakah section `requirements` atau `core_features` memuat sub-bagian Batasan/Constraints dan Non-Goals.
   - `save_prd_section` tetap mengizinkan penyimpanan, tetapi mengembalikan `warnings` dan `next_steps` aktif bila salah satunya belum ditulis.
4. **Penjagaan di Task (`create_tasks` & `get_next_task`):**
   - `createTasksTx` mewajibkan minimal 1 butir `out_of_scope` untuk task implementasi fitur (`feature_key !== "_foundation"`) apabila fitur induknya belum memiliki `non_goals`.
   - `get_next_task` menyuntikkan `task.out_of_scope`, `context.feature_boundaries` (`constraints` + `non_goals`), serta aturan ketat di `rules` dan `implementationRules` agar agent tidak menebak saat menemui ambiguitas.
5. **Propagasi ke DesignKit (`buildDesignWorkContext`):**
   - `linked_features` pada konteks kerja DesignKit (`get_next_design_work`) membawa `constraints` dan `non_goals` agar desainer AI mematuhi batasan produk sejak tahap desain UI.

## Konsekuensi

- **Positif:** Agent mendapatkan pagar 3 sisi (*In-Scope + Constraints + Non-Goals/Out-of-Scope*) sejak tahap `questions` hingga eksekusi kode tanpa menghambat pengeditan manual user di Dashboard.
- **Perhatian:** Project lama yang sudah ada sebelum migrasi `0026` memiliki `[]` sebagai default `constraints`, `non_goals`, dan `out_of_scope`; bila `non_goals` fitur masih kosong, pemanggilan `create_tasks` berikutnya pada fitur tersebut harus menyertakan `out_of_scope` per task.
