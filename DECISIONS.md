# DECISIONS.md — Catatan Keputusan Teknis & Versi Library VibeKit

Dokumen ini mencatat seluruh keputusan arsitektur, versi paket yang diverifikasi, dan penyelesaian ambiguitas selama pembangunan VibeKit sesuai `prd.md`.

## Versi Library Terpasang (Baseline M0)
- **Next.js**: `16.4.6` (App Router, `runtime = "nodejs"` untuk `/api/mcp`)
- **React / React DOM**: `19.3.0`
- **TypeScript**: `^5` (`strict: true`)
- **Tailwind CSS**: `4.3.3` (`@tailwindcss/turbopack`)
- **Vitest**: `5.1.0`
- **Zod**: `4.6.7` (untuk validasi terpusat `src/lib/schemas`)
- **lucide-react**: `1.73.0`
- **Drizzle ORM / Kit**: `drizzle-orm@0.45.4` + `drizzle-kit@0.31.11`
- **PostgreSQL Driver**: `pg@8.23.1` (`@types/pg@8.23.1`)
- **Auth**: `better-auth@1.7.25` (email+password, `usePlural: true`, tabel `users`/`sessions`/`accounts`/`verifications` dengan `id` bertipe `text` hasil generate CLI)
- **MCP SDK**: `@modelcontextprotocol/sdk@1.32.2` (`WebStandardStreamableHTTPServerTransport` stateless + `enableJsonResponse: true` di `/api/mcp`)
- **Data Fetching Klien**: `@tanstack/react-query@5.107.1` (polling events 3 detik)
- **Mind Map**: `@xyflow/react@12.12.1` (tata letak otomatis kiri→kanan untuk RootNode, FeatureNode, SubFeaturePanel)
- **Markdown Render**: `react-markdown@10.1.0` + `remark-gfm@4.0.1` (tanpa raw HTML / tanpa `rehype-raw`)
- **Kanban Drag & Drop**: `@dnd-kit/core@6.3.1` + `@dnd-kit/sortable@10.0.0` + `@dnd-kit/utilities@3.2.2`
- **Rate Limit**: `@upstash/ratelimit@2.2.1` + `@upstash/redis@1.41.0` (60 req/menit per token pada `/api/mcp`, fallback no-op bila env kosong)

## Keputusan Arsitektural
1. **Next.js 16 Proxy & `cacheComponents`**:
   - Sesuai `node_modules/next/dist/docs`, `middleware.ts` telah deprecated dan diganti oleh `src/proxy.ts`. VibeKit menggunakan `src/proxy.ts` untuk optimistic redirect `/app/*` ke `/login`, sekaligus validasi sesi penuh di server layout & route handlers.
   - `cacheComponents` & `partialPrefetching` dinonaktifkan di `next.config.ts` karena tidak mendukung segmen konfigurasi `export const runtime = "nodejs"` pada `/api/mcp/route.ts` (§5, §20) dan berpotensi menahan state form antar-project via `<Activity>`.
1. **Pemisahan Lapisan (`src/core/*` vs `src/db/*` vs `src/mcp/*` vs `src/app/*`)**: Logika domain murni (state machine, validator struktur/task, task picker) ditempatkan di `src/core/*` tanpa ketergantungan HTTP atau Drizzle agar mudah diuji unit secara deterministik.
2. **Database Driver**: Menggunakan `drizzle-orm/node-postgres` (`pg.Pool` dengan `max: 5`), bukan `neon-http`, karena transaksi interaktif dan `SELECT ... FOR UPDATE SKIP LOCKED` wajib untuk `get_next_task`, `save_structure`, dan pencatatan `events` atomik.
3. **Bahasa Default**: Bahasa Indonesia sebagai bahasa default antarmuka, pesan error MCP, dan `LANGKAH_BERIKUTNYA` (§0.7), dengan dukungan `language: "en"` per project.
4. **Polling 3 Detik**: Menggunakan TanStack Query polling ke `/api/app/projects/:id/events?after=<id>` alih-alih WebSocket/SSE agar kompatibel penuh dengan deployment serverless Vercel Hobby.
