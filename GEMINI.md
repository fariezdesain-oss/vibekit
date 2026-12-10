# Panduan Pengembangan Repo VibeKit (Gemini / Antigravity)

- Baca `AGENTS.md`, `prd.md` (bila tersedia), `README.md`, `DECISIONS.md`, dan `GLOSSARY.md` sebelum menulis atau mengubah kode.
- Pertahankan pemisahan lapisan (`src/core/*`, `src/db/*`, `src/mcp/*`, `src/app/*`) dan satu sumber kebenaran skema Zod di `src/lib/schemas/*`.
- Setelah setiap perubahan, jalankan `pnpm typecheck && pnpm lint && pnpm test`.

