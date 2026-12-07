# ADR 0010: Kebijakan Otomatis Better Auth & Blueprint Resource (`Auto-Better-Auth`)

- **Status:** Diterima
- **Tanggal:** 2026-12-08
- **Terkait:** `GLOSSARY.md`, `DECISIONS.md` (#42), `src/core/auth-policy.ts`, `src/core/auth-blueprint.ts`

## Konteks

Setiap proyek pengguna di VibeKit yang membutuhkan fitur register, login, akun, atau pembagian peran sebelumnya rentan menghadapi asumsi AI coding agent yang tidak konsisten (misalnya menulis hashing password manual, custom JWT dengan `jsonwebtoken`, atau memakai API `next-auth` lama yang usang).

## Keputusan

1. **Deteksi Kebijakan Deterministik Tanpa Migrasi DB (`src/core/auth-policy.ts`):**
   - `detectProjectAuthPolicy` mengevaluasi Ide proyek, jawaban klarifikasi, struktur fitur, serta template/platform proyek secara deterministik (*derived*, zero DB migration).
   - Detektor memakai frasa presisi untuk mencegah *false-positive* (mis. `"daftar produk"` vs `"daftar akun"`), menghormati *explicit provider override* dari user (mis. `Clerk`, `Supabase Auth`, `Firebase Auth`, `Auth0`), dan memetakan matriks kompatibilitas 18 starter template VibeKit (mengaktifkan Better Auth untuk 11 template JS/TS server-capable + 2 template Supabase kecuali user memilih Supabase Auth, serta mengecualikan 5 template non-JS/offline-only tanpa backend TS).
2. **Blueprint Resmi Sebagai MCP Resource (`src/core/auth-blueprint.ts`, `src/mcp/resources.ts`):**
   - Menyediakan `vibekit://guides/better-auth` pada `/api/mcp` dan `/api/oauth/all/mcp` berisi konfigurasi resmi `better-auth` (+ `@better-auth/expo`), `drizzleAdapter`, route `/api/auth/[...all]`, CLI `npx auth@latest generate`, env (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`), serta larangan auth manual.
3. **Penegakan Non-Blocking di PRD + Wajib di Eksekusi & Agent Rules:**
   - `save_prd_section` dan `PrdViewer` menjalankan `inspectPrdAuthCompliance` pada section `tech_stack`, `architecture`, dan `database_schema` untuk memberi `auth_warnings` aktif tanpa memblokir penyimpanan.
   - `claimNextTaskTx` + `get_next_task` menyuntikkan `context.auth_contract` dan aturan wajib Better Auth ke setiap task `_foundation` atau task terkait autentikasi/izin.
   - `renderAgentRules` menyisipkan blok `## Autentikasi (Better Auth)` pada `AGENTS.md`, `CLAUDE.md`, dan `GEMINI.md`, serta Dashboard `AppHeader` menampilkan badge `Better Auth` secara transparan.

## Konsekuensi

- **Positif:** Agent mendapatkan kontrak autentikasi terstandar sejak tahap klarifikasi hingga eksekusi kode tanpa menebak-nebak atau menulis auth manual berisiko tinggi, sementara proyek non-auth dan proyek non-JS/offline murni tetap tidak terganggu.
- **Perhatian:** Jika di masa depan dibutuhkan tombol override manual persisten di pengaturan proyek, `resolveProjectAuthPolicyFromProject` siap diperluas membaca kolom preferensi tanpa mengubah antarmuka domain di `src/core/auth-policy.ts`.
