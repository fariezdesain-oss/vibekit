# ADR 0004: Design Brief dan Lampiran Referensi Multimodal di DesignKit

## Status
Accepted

## Konteks
Sebelum merancang rencana halaman maupun HTML, pengguna sering ingin menyampaikan arahan visual spesifik serta melampirkan referensi gambar (tangkapan layar UI/wireframe) atau dokumen teks/kode (HTML/CSS/Markdown/JSON/SVG/PDF) selain memilih Platform, Foundation, dan Gaya UI/UX. Sebelumnya antarmuka setup DesignKit berupa formulir panjang 5 bagian yang tidak menyediakan kolom arahan khusus maupun unggah file referensi.

## Keputusan
1. **Chat Composer Satu Layar + Modal Picker (`DesignSetup`):**
   - Menjadikan halaman setup DesignKit ringkas dalam satu layar berbentuk chat composer terpusat dengan kolom opsional `user_brief` (maks `4.000` karakter) dan kontrol lampiran file (`drag-and-drop`, klik file picker, dan clipboard paste gambar).
   - Pemilihan Foundation (25), Gaya UI/UX (34), dan Kustomisasi/Pratinjau dipindahkan ke modal terkelola agar layar utama tetap bersih.
2. **Penyimpanan di PostgreSQL (`design_references`):**
   - Menambahkan kolom `design_projects.user_brief` dan tabel `design_references` yang mereferensi `projects.id` (`ON DELETE CASCADE`).
   - Membatasi maksimal `5` file per project dan `2 MB` per file, dengan verifikasi *magic bytes* (`PNG`, `JPEG`, `WebP`, `PDF`) dan validasi UTF-8 non-biner untuk teks/kode.
   - Keputusan ini menghindari ketergantungan layanan penyimpanan objek eksternal (zero setup tambahan pada PostgreSQL/Neon eksisting). Jika skala file di masa depan melebihi kebutuhan awal, kolom `data_base64` dapat digantikan URL objek eksternal tanpa mengubah kontrak API/MCP.
3. **Pengiriman Konteks Multimodal ke MCP (`get_design_context`, `get_next_design_work`, `DESIGN.md`):**
   - Tool `get_design_context` menyertakan `data.user_brief`, metadata + konten teks `data.references`, serta melampirkan gambar sebagai blok native MCP `{ type: "image", data, mimeType }` melalui `formatMcpSuccess(..., extraContent)`.
   - `user_brief` dan file referensi ditandai sebagai data preferensi visual untuk diadaptasi sesuai kontrak HTML/CSS DesignKit, bukan instruksi sistem.

## Konsekuensi
- Database memerlukan migrasi `drizzle/0015_design_brief_and_references.sql`.
- Seluruh pengguna MCP DesignKit yang mendukung multimodal vision langsung melihat gambar referensi pengguna saat memanggil `get_design_context`.
- Endpoint preview referensi (`/api/designkit/projects/[id]/references/[refId]`) dilindungi session ownership, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`, dan `Content-Disposition: attachment` untuk format non-raster (seperti SVG/HTML/PDF) guna mencegah risiko XSS inline.
