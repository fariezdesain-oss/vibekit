# Panduan Pengembangan Repo VibeKit (Claude Code)

- Baca `AGENTS.md`, `prd.md` (bila tersedia), `README.md`, `DECISIONS.md`, dan `GLOSSARY.md` sebelum menulis atau mengubah kode.
- Ikuti aturan pemisahan lapisan: `src/core/*` (logika domain murni), `src/db/*` (Drizzle + `node-postgres` Pool), `src/mcp/*` (adaptor MCP stateless), `src/app/*` (Next.js App Router UI & API).
- Setelah setiap perubahan, jalankan `pnpm typecheck && pnpm lint && pnpm test`.

