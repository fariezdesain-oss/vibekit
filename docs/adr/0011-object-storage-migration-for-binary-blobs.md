# ADR 0011: Arsitektur Migrasi Object Storage untuk Binary Blobs (`BlobStorageAdapter`)

- **Status:** Disetujui (Target Skala Berikutnya)
- **Tanggal:** 2026-12-10
- **Terkait:** `DECISIONS.md` (#47), `src/db/schema.ts`, `src/db/repositories/oauth/gc.ts`, `src/app/api/internal/cron/cleanup/route.ts`

## Konteks

Saat ini VibeKit menyimpan lampiran biner berukuran kecil hingga menengah langsung di PostgreSQL sebagai `data_base64` pada 4 tabel:
1. `project_attachments` (lampiran ide & spesifikasi proyek)
2. `design_references` (gambar referensi UI DesignKit)
3. `design_media_assets` (aset gambar `vk-asset://<slug>`)
4. `design_comment_attachments` (tangkapan layar & dokumen revisi DesignKit)

Penyimpanan inline base64 menyederhanakan deployment awal tanpa layanan objek eksternal, tetapi menambah ukuran tabel PostgreSQL dan payload memori Node.js sekitar 33% dibanding biner mentah. Sebelum skala pengguna tumbuh tinggi, kita perlu membatasi pertumbuhan tabel sekaligus menyiapkan antarmuka bersih untuk migrasi ke object storage (Vercel Blob / Cloudflare R2 / AWS S3).

## Keputusan

1. **Mitigasi Jangka Pendek di PostgreSQL (`src/core/design-comment-attachments.ts`, `src/db/repositories/oauth/gc.ts`):**
   - Menetapkan kuota lampiran komentar per proyek (`MAX_COMMENT_ATTACHMENTS_PER_PROJECT = 30` file, total `30 MB`).
   - Menjalankan pekerjaan pembersihan harian terjadwal via `/api/internal/cron/cleanup` (`vercel.json`) untuk mengosongkan `data_base64` pada komentar berstatus `resolved` yang berumur > 30 hari serta memangkas `oauth_auth_codes`, `oauth_tokens`, dan `oauth_clients` kedaluwarsa.
2. **Abstraksi Antarmuka `BlobStorageAdapter` (Target Fase Skala Berikutnya):**
   ```ts
   export interface BlobStorageAdapter {
     put(params: {
       key: string;
       body: Uint8Array;
       contentType: string;
     }): Promise<{ key: string; url: string; sizeBytes: number }>;

     getSignedUrl(params: {
       key: string;
       expiresInSeconds: number;
       contentDisposition?: string;
     }): Promise<string>;

     delete(key: string): Promise<void>;
   }
   ```
3. **Strategi Migrasi Bertahap (*Dual-Read* Tanpa Downtime):**
   - Tambahkan kolom opsional `storage_key TEXT` pada keempat tabel lampiran di PostgreSQL dan jadikan `data_base64` nullable di semua tabel tersebut.
   - Tulis unggahan baru ke object storage melalui `BlobStorageAdapter` (mengisi `storage_key`, membiarkan `data_base64 = NULL`).
   - Endpoint pembacaan dan utilitas MCP memeriksa `storage_key` terlebih dahulu (redirect/fetch via `getSignedUrl` berumur pendek atau streaming terautentikasi) dengan fallback ke `data_base64` untuk baris lama hingga skrip backfill selesai.

## Konsekuensi

- **Positif:** Ukuran database PostgreSQL terkendali sejak sekarang oleh cron GC harian, dan jalur migrasi ke Vercel Blob / S3 / R2 memiliki kontrak adapter yang jelas tanpa merusak kompatibilitas baris eksisting.
- **Perhatian:** Implementasi `BlobStorageAdapter` untuk produksi wajib mempertahankan verifikasi kepemilikan proyek (`userId === project.userId`) sebelum menerbitkan signed URL atau melakukan streaming konten biner, serta menonaktifkan caching publik (`Cache-Control: private, no-store`).
