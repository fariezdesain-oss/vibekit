# VibeKit

Platform web + server MCP remote untuk membantu pemula vibecoding: dari **ide (beserta lampiran gambar/dokumen opsional) → pertanyaan klarifikasi → peta fitur (mind map) → PRD 7 bagian → papan Kanban → implementasi bertahap oleh AI agent** (Claude Code, Codex, Antigravity, dll.) melalui Model Context Protocol (MCP).

## Arsitektur & Prinsip Utama
- **Agent = otak.** Agent milik pengguna merumuskan pertanyaan klarifikasi, peta fitur, PRD, task, dan menulis kode di komputer pengguna.
- **VibeKit = tangan + memori + pemandu.** Menyimpan state project di PostgreSQL, memvalidasi skema dengan Zod, mengembalikan `LANGKAH_BERIKUTNYA` di setiap tool MCP, dan menampilkan dashboard live (polling 3 detik).
- **Zero LLM cost di server:** Tidak ada pemanggilan LLM dari server VibeKit dan tidak ada kode sumber pengguna yang disimpan di server.
- **Lampiran Input Ide Lintas Tahap (`ProjectAttachment`):** Pengguna dapat melampirkan hingga **5 file (`<= 2 MB/file`)** saat input Ide atau halaman Pertanyaan (`PNG`/`JPEG`/`WebP`, `PDF` berbasis teks, `DOCX`/`XLSX`, serta file teks/kode `MD`/`TXT`/`CSV`/`JSON`/`YAML`/`SQL`/`HTML`/`CSS`/`SVG`), yang dibaca AI melalui tool MCP `get_project_attachments`, resource `vibekit://project/{project_id}/attachments`, `get_project_status`, `get_answers`, `get_design_context`/`get_next_design_work`, serta `get_next_task` (total **18** tool VibeKit + **12** tool DesignKit = **30** tool gabungan).
- **Craft Guardrails & Revision Presets di DesignKit:** Memadukan prinsip inti dari [`miqdadbadjuber/anti-slop`](https://github.com/miqdadbadjuber/anti-slop) (MIT) dan [`pbakaus/impeccable`](https://github.com/pbakaus/impeccable) (Apache-2.0) langsung ke DesignKit melalui 4 *Surface Modes* (`persuade`/`operate`/`read`/`experience`), *Hard Gate* & aturan linter `L01`/`L10`–`L38`, *Craft Score* (`0`–`100`, Grade `A`–`D`), 7 panduan spesialis *on-demand* via `vibekit://designkit/craft-guides/{topic}`, serta 10 preset aksi revisi cepat di Canvas DesignKit.

## Tech Stack
- **Framework:** Next.js 16 (App Router, TypeScript `strict: true`)
- **UI:** Tailwind CSS v4, `lucide-react`, `@xyflow/react`, `@dnd-kit/core` + `@dnd-kit/sortable`, `react-markdown` + `remark-gfm`
- **Database:** PostgreSQL (Neon) + Drizzle ORM + `node-postgres` (`pg.Pool`, `max: 5`)
- **Auth:** Better Auth (email + password)
- **MCP Server:** `@modelcontextprotocol/sdk` (`WebStandardStreamableHTTPServerTransport`, stateless, `POST /api/mcp`, `POST /api/designkit/mcp`, serta endpoint OAuth 2.1 `POST /api/oauth/mcp`, `/api/oauth/designkit/mcp`, `/api/oauth/all/mcp`)
- **Client Data:** TanStack Query (polling `/events` tiap 3 detik)
- **Rate Limit:** Upstash Ratelimit (opsional, env-driven)

## Setup Lokal

1. Salin `.env.example` menjadi `.env.local` dan lengkapi nilainya:
   ```bash
   cp .env.example .env.local
   ```
   Variabel wajib:
   - `DATABASE_URL` — Connection string PostgreSQL (Neon pooled; gunakan direct URL jika migrasi mengalami kendala).
   - `BETTER_AUTH_SECRET` — String acak minimal 32 karakter.
   - `BETTER_AUTH_URL` & `NEXT_PUBLIC_APP_URL` — `http://localhost:3000` untuk lokal.
   - `API_TOKEN_ENCRYPTION_KEY` — Opsional; kunci khusus enkripsi AES-256-GCM token API untuk fitur Lihat/Salin (jika kosong, otomatis memakai `BETTER_AUTH_SECRET`). Dukungan rotasi tersedia melalui `API_TOKEN_ENCRYPTION_KEY_PREVIOUS` (daftar kunci lama dipisah koma).
   - `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` — Opsional (jika kosong, rate limiter otomatis mode no-op).
   - `CRON_SECRET` — Opsional di lokal; wajib di produksi untuk mengautentikasi cron pembersihan retensi OAuth & lampiran (`/api/internal/cron/cleanup`).

2. Pasang dependensi:
   ```bash
   pnpm install
   ```

3. Jalankan migrasi database:
   ```bash
   pnpm drizzle-kit migrate
   ```

4. Seed katalog 18 starter template adaptif (platform `web`/`desktop`/`mobile` & storage `local`/`non_local`) dan 25 fondasi desain DesignKit (19 Brand Foundations + 6 Klasik):
   ```bash
   pnpm tsx scripts/seed-templates.ts
   pnpm tsx scripts/seed-foundations.ts
   ```
   *(Catatan: 18 starter template dan 25 palet warna/fondasi bawaan + 6 Kit Gaya UI/UX Resmi lengkap dengan Style Kit & Showcase spesimen hidup + Mode Bebas (`custom`) + paket handoff ekspor ZIP (`tokens/figma-variables.json` W3C Design Tokens dan `index.html` Interactive Prototype Viewer) juga tersedia otomatis dari fallback katalog meski seed manual belum dijalankan ulang. Transisi tahap Struktur -> PRD -> Kanban -> Eksekusi dijaga oleh Human-in-the-Loop Approval Gates, dan DesignKit berjalan opsional sebagai endpoint MCP terpisah `POST /api/designkit/mcp` maupun gabungan `POST /api/oauth/all/mcp`.)*

5. Jalankan server pengembangan:
   ```bash
   pnpm dev
   ```

> **Catatan Pemindahan / Copy Proyek di Windows:** Jika proyek disalin atau diekstrak dari `.rar`/`.zip` bersama `node_modules`, menjalankan `pnpm dev` akan otomatis mendeteksi dan memperbaiki `node_modules` & `.next` melalui hook `predev --auto-repair`. Untuk salinan yang lebih kecil dan cepat tanpa `node_modules`, Anda tetap bisa memakai `git clone` atau `.\scripts\copy-project.ps1 -Destination "D:\Target\VibeKit"`.

## Perintah Verifikasi
- `pnpm typecheck` — `next typegen && tsc --noEmit`
- `pnpm lint` — ESLint
- `pnpm test` — Unit & integration test (Vitest)
- `pnpm build` — Build produksi Next.js
- `pnpm tsx scripts/smoke-mcp.ts --url http://localhost:3000/api/mcp --token vk_... [--cookie "..."]` — Uji alur MCP VibeKit end-to-end
- `pnpm tsx scripts/smoke-design.ts --url http://localhost:3000 --token vk_... [--project-id <uuid> --cookie "..."]` — Uji dual-MCP & alur DesignKit end-to-end

## Deployment Produksi (Vercel + Neon)
1. Buat database PostgreSQL di **Neon** dan salin `DATABASE_URL`.
2. Buat project **Vercel** dari repository ini dan isi seluruh env produksi (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL` sesuai domain produksi, serta `API_TOKEN_ENCRYPTION_KEY` jika ingin memisahkan kunci enkripsi token).
   - *(Catatan shared database: Jika lokal dan Vercel berbagi satu database Neon yang sama, nilai `API_TOKEN_ENCRYPTION_KEY` — atau fallback `BETTER_AUTH_SECRET` bila tidak disetel — harus identik antara keduanya agar tombol **Lihat/Salin** token tidak mengembalikan `409 DECRYPTION_FAILED`.)*
3. Jalankan migrasi database & seed katalog terhadap database produksi:
   ```bash
   pnpm drizzle-kit migrate
   pnpm tsx scripts/seed-templates.ts
   pnpm tsx scripts/seed-foundations.ts
   ```
4. Verifikasi ke-5 endpoint MCP (`/api/mcp`, `/api/designkit/mcp`, `/api/oauth/mcp`, `/api/oauth/designkit/mcp`, dan `/api/oauth/all/mcp`) berjalan pada `runtime = "nodejs"` (`maxDuration = 300`).
5. Buka `/app/connect`, buat token API baru, lalu jalankan smoke test terhadap domain produksi:
   ```bash
   pnpm tsx scripts/smoke-mcp.ts --url https://<domain-anda>/api/mcp --token vk_...
   pnpm tsx scripts/smoke-design.ts --url https://<domain-anda> --token vk_...
   ```
6. Uji kompatibilitas harness aktual dan perbarui tabel di [docs/compat.md](docs/compat.md).
