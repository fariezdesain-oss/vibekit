# VibeKit

Platform web + server MCP remote untuk membantu pemula vibecoding: dari **ide → pertanyaan klarifikasi → peta fitur → PRD → daftar task → implementasi oleh AI agent** (Claude Code, Codex, Antigravity, dll.) melalui Model Context Protocol (MCP).

## Prinsip Utama
- **Agent = otak.** Agent pengguna yang merumuskan pertanyaan, struktur fitur, PRD, task, dan menulis kode di komputer pengguna.
- **VibeKit = tangan + memori + pemandu.** Menyimpan state project, memvalidasi skema, mengembalikan instruksi `LANGKAH_BERIKUTNYA`, dan menampilkan dashboard live.
- **Tidak ada pemanggilan LLM di server VibeKit** dan VibeKit tidak menyentuh kode sumber pengguna.

## Prasyarat Lokal
- Node.js `>= 20`
- `pnpm` (`>= 10`)
- PostgreSQL (lokal atau Neon)

## Setup Cepat
1. Salin `.env.example` menjadi `.env.local` dan isi `DATABASE_URL` serta `BETTER_AUTH_SECRET`.
2. Pasang dependensi: `pnpm install`
3. Jalankan migrasi database: `pnpm drizzle-kit migrate`
4. (Opsional) Seed template starter: `pnpm tsx scripts/seed-templates.ts`
5. Jalankan server pengembangan: `pnpm dev`

## Perintah Verifikasi
- `pnpm typecheck` — Pemeriksaan TypeScript (`strict: true`)
- `pnpm lint` — Pemeriksaan ESLint
- `pnpm test` — Menjalankan unit & integration test (Vitest)
- `pnpm build` — Build produksi Next.js
