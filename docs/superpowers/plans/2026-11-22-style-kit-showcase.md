# Style Showcase & Style Kit: Rencana Implementasi

> **Untuk agent pelaksana:** REQUIRED SUB-SKILL: gunakan `superpowers:subagent-driven-development` (disarankan) atau `superpowers:executing-plans`. Langkah memakai checkbox `- [ ]`. Setiap task wajib TDD (Red, Green, Refactor) dan diakhiri `pnpm typecheck && pnpm lint && pnpm test`.

**Goal:** Di modal "Atur Fondasi & Gaya Desain", tiap gaya UI/UX punya **sampel hidup yang lengkap** (UI, tombol, ikon, grafik, form, navigasi, state, gerak) dengan palet mengikuti fondasi terpilih, dan **hasil rancangan agent wajib identik dengan sampel itu**.

**Architecture:** Satu sumber kebenaran per gaya, disebut **Style Kit**: CSS komponen + dialek ikon + skin grafik + profil gerak + aturan lint. Kit disuntik ke setiap frame DesignKit oleh `renderFrameHtml`, dipakai komposer sampel (picker), dan dikirim ke agent lewat MCP.

**Tech Stack:** TypeScript strict, Next.js 16 (client component), Zod 4, `parse5` + `css-tree`, Vitest. **Tanpa dependensi baru.**

**Spec:** `docs/superpowers/specs/2026-11-22-style-kit-showcase-design.md`

## Global Constraints

- Baca `AGENTS.md`, `prd.md`, `DECISIONS.md`. Sebelum menyentuh API Next.js, baca `node_modules/next/dist/docs/`.
- Pemisahan lapisan: logika murni di `src/design/*` (tanpa Drizzle/HTTP), UI di `src/components/*`, adaptor MCP tipis. Satu sumber skema Zod di `src/lib/schemas/*`.
- Batas HTML agent 204.800 byte (L01). Kontras teks >= 4,5:1, teks besar dan segmen grafik >= 3:1. Target sentuh >= 44 px. Palet aktif maksimal 2 sampai 3 inti + 1 aksen.
- Teks UI Bahasa Indonesia, **tanpa em dash (`—`)**, tanpa emoji, tanpa CTA generik ("Mulai Sekarang", "Pelajari Selengkapnya"), tanpa buzzword ("revolusioner", "canggih", "mulus").
- Gerak: durasi 120 sampai 360 ms (Pixel Art memakai `steps()`), nonaktif di `prefers-reduced-motion: reduce`. Dilarang `transition: all` dan animasi `infinite` pada dial MOTION 1.
- Commit kecil `feat|fix|test|docs(designkit): ringkas`.

## Review Focus

1. **Fondasi ekstrem** (fondasi gelap + gaya memaksa terang, atau primer pucat): kontras seluruh pasangan sampel untuk 25 fondasi x 37 gaya. Dipin di Task 5 & 10b.
2. **Ukuran HTML agent** meledak karena menyalin pustaka ikon (L01 200 KB). Snippet ikon dibatasi dan lint memperingatkan. Dipin di Task 12.
3. **Halaman lama** (dibuat sebelum kit) bergeser tampilannya. Kit memakai `:where()` dan test regresi render membandingkan halaman lama. Dipin di Task 2.
4. **Overflow horizontal di 390 px** pada sampel (R-03). Dipin di Task 6 dan Task 15.
5. **Performa** 12 frame berisi blur sekaligus di kanvas. Blur dibatasi 2 permukaan per halaman dan frame di luar viewport dijeda oleh `PageFrame`. Dipin di Task 12 (L26).

---

## Tasks

- [x] **Task 0:** Spike kemampuan sanitizer (`tests/unit/design-kit-sanitizer-probe.test.ts`, `docs/adr/0005-style-kit-and-showcase.md`)
- [x] **Task 1:** Kontrak kit, registry 34 gaya, token baru (`src/design/styles/kit/types.ts`, `registry.ts`, `src/design/tokens.ts`)
- [x] **Task 2:** CSS komponen dasar + suntik ke render (`src/design/styles/kit/base.ts`, `motion.ts`, `src/design/render.ts`)
- [x] **Task 3:** Mesin ikon 9 dialek (`src/design/styles/kit/icons.ts`)
- [x] **Task 4:** Mesin grafik (`src/design/styles/kit/charts.ts`)
- [x] **Task 5:** Komposer sampel + 4 gaya pilot (`src/design/styles/kit/showcase.ts`, `conformance.ts`, 4 skin pilot)
- [x] **Task 6:** UI picker daftar bernomor + stage hidup (`style-stage-helpers.ts`, `StyleShowcaseStage.tsx`, `StyleSwitcherList.tsx`, `UiStylePicker.tsx`, `DesignPickerModal.tsx`, `DesignSetup.tsx`)
- [x] **Task 6b:** Sinkronisasi `UiStylePicker` & hitungan gaya dinamis di `DesignWorkspace.tsx`
- [x] **Task 7:** Skin batch Clean & Modern + Typographic & Editorial + Tone & Contrast (7 gaya)
- [x] **Task 8:** Skin batch Tactile & Dimensional + Translucent & Fluid (4 gaya)
- [x] **Task 9:** Skin batch Expressive & Bold + Retro & Futuristic + Layout & Systems (10 gaya)
- [x] **Task 10:** Skin batch Craft & Organic + Motion & Narrative (9 gaya)
- [x] **Task 10b:** Tiga gaya baru (35. Material You, 36. Terminal, 37. Manga) + angka dinamis
- [x] **Task 11:** Kontrak MCP, `DESIGN.md`, `export.zip`, dan resource `style-reference`
- [x] **Task 12:** Lint konformasi gaya & anti-slop L22–L26
- [x] **Task 13:** Akses acuan gaya dari kanvas (`DesignWorkspace.tsx`, `PageFocusModal.tsx`)
- [x] **Task 14:** Dokumentasi (`DECISIONS.md`, `GLOSSARY.md`, `README.md`, `ADR 0005`, `scripts/smoke-design.ts`)
- [ ] **Task 15:** Verifikasi akhir, audit antislop, QA browser, dan whole-branch code review

