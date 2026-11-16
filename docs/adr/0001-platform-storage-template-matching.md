# ADR 0001: Pemodelan Target Platform, Storage Mode, dan Filtering Template Adaptif

## Status
Accepted

## Konteks
Pengguna membutuhkan kontrol eksplisit di tahap awal (input ide) untuk memilih target platform (`Website`, `Desktop App`, `Mobile`, termasuk kombinasi mix bebas) serta pilihan penyimpanan database (`Lokal` vs `Non-Lokal`), dan daftar template starter harus otomatis menyesuaikan pilihan tersebut dengan variasi yang kaya tanpa label `"Gratis"`.

## Keputusan
1. Menambahkan tipe domain murni (`TargetPlatform`, `StorageMode`, `TemplateStorageSupport`) dan algoritma pemeringkatan/filter `filterAndSortTemplates` di `src/core/templates.ts` (tanpa dependensi DB/UI).
2. Menambahkan kolom `platforms` (`jsonb`, default `[]`) dan `storage_mode` (`text`, nullable) pada tabel `projects` (`drizzle/0007_natural_jubilee.sql`), bersifat opsional sehingga alur input ide cepat tetap berjalan tanpa hambatan.
3. Menyimpan metadata `platforms` dan `storage` di dalam `TemplateStack` (kolom `stack` JSONB pada `templates`) serta menggabungkan baris DB aktif dengan `DEFAULT_STARTER_TEMPLATES` pada `templates-repo.ts` agar 18 variasi starter langsung tersedia meski seed manual belum dijalankan ulang.
4. Meneruskan `platforms` dan `storage_mode` melalui Zod schema (`src/lib/schemas/project.ts`) ke tool MCP (`start_project`, `get_project_status`, `get_structure`, `get_answers`, `get_next_task`).

## Konsekuensi
- AI agent MCP selalu menerima preferensi platform dan database sejak tahap awal bahkan ketika pengguna tidak memilih template spesifik.
- Database existing perlu menjalankan `pnpm drizzle-kit migrate` untuk menambahkan kolom `platforms` dan `storage_mode` pada tabel `projects`.
