<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Panduan Pengembangan Repo VibeKit

- Baca `prd.md` (bila tersedia) serta `README.md`, `DECISIONS.md`, dan `GLOSSARY.md` sebelum mengubah arsitektur.
- Domain murni berada di `src/core/*`, skema Zod terpusat di `src/lib/schemas/*`, akses DB transaksional di `src/db/repositories/*`, adaptor MCP di `src/mcp/*`, dan UI/API di `src/app/*`.
- Wajib menggunakan `pg.Pool` (`drizzle-orm/node-postgres`), bukan `neon-http`.
- Setelah setiap perubahan, wajib menjalankan `pnpm typecheck && pnpm lint && pnpm test`.
