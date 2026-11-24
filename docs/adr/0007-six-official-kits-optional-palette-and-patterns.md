# ADR 0007: 6 Kit Gaya UI/UX Resmi, Pemisahan Palet Warna Opsional, dan Pola Latar

- **Status:** Disetujui (2026-11-24)
- **Terkait:** [ADR 0006](0006-style-dna-and-crud-modal.md), `design/*.zip`, `scripts/extract-design-kits.mjs`, `src/design/kits/*`, `src/design/styles/*`, `src/design/render.ts`

## Konteks

Katalog 37 gaya UI/UX sebelumnya memakai CSS skin sintetis di atas `base.ts`, sementara pengguna menghendaki pengalaman DesignKit yang 100% autentik dan konsisten dengan 6 aset kit resmi di `design/*.zip`. Selain itu:

1. **Fondasi & Gaya tercampur**: Sebelumnya `foundation_slug` wajib (`NOT NULL`) dan menimpa warna maupun tipografi gaya UI/UX sehingga pengguna tidak bisa memakai tampilan asli dari gaya UI/UX tanpa terpengaruh warna/font fondasi.
2. **Pola Latar belum diekspos**: Tiap kit di `design/*.zip` memiliki pola latar khas (`dots`, `grid`, `stripes`, `checker`, `zigzag`, `plus`, `lines`, `halftone`, `waves`, `bubbles`, `aurora`), tetapi belum tersedia pemilih UI maupun penyimpanan token untuk mengatur pola latar proyek.

## Keputusan

1. **6 Kit Gaya UI/UX Resmi (`STYLE_KIT_VERSION = "3.0.0"`):**
   - Menghapus ke-37 gaya sintetis dan menggantinya dengan tepat 6 gaya resmi yang aset CSS, sprite SVG, Google Fonts, dan HTML spesimen 6-bagiannya (`foundation`, `interface`, `layout`, `icons`, `diagram`, `motion`) diekstrak secara deterministik dari `design/*.zip` ke `src/design/kits/*` lewat `scripts/extract-design-kits.mjs`:
     1. `neo-brutalism` (`nb-`)
     2. `claymorphism` (`cl-`)
     3. `glassmorphism` (`gl-`)
     4. `liquid-glass` (`nb-` + Glass Overrides)
     5. `maximalism` (`mx-`)
     6. `neumorphism` (`nm-`)
   - Slug lama dipetakan melalui alias/fallback ke salah satu dari 6 gaya resmi (`DEFAULT_DESIGN_UI_STYLE_SLUG = "neo-brutalism"`).

2. **Pemisahan Palet Warna Opsional (`design_projects.foundation_slug` nullable):**
   - `Fondasi` di-rename di antarmuka menjadi **Palet Warna (Opsional)** dan kolom `design_projects.foundation_slug` diubah menjadi nullable (default UI: `null` / **Warna Asli Gaya**).
   - Ketika `foundation_slug === null`, `resolveDesignTokens` mengembalikan `styleDef.nativeTokens` (warna & tipografi asli gaya).
   - Ketika pengguna memilih Palet Warna (atau mengisi Warna Utama Kustom hex), Color Adaptation Bridge (`renderKitPaletteBridgeCss` di `src/design/render.ts`) menerjemahkan `--vk-color-*` dan `mode` ke token CSS asli kit (`--nb-*`, `--cl-*`, `--gl-*`, `--mx-*`, `--nm-*`) tanpa mengubah struktur bentuk, bayangan, border, maupun font khas gaya.

3. **Pola Latar (`tokens_override.backgroundPattern`), Mode Warna, & Kombinasi Per Halaman:**
   - Menyimpan pilihan pola latar default di `tokens_override.backgroundPattern` (default `"none"`), mode warna di `tokens_override.backgroundPatternTone` (`"neutral"` default vs `"colored"` autentik bawaan kit), kombinasi pola proyek di `tokens_override.backgroundPatternCombo` (maks 6 entri `{ pattern, tone }`), serta override per halaman di `tokens_override.pageBackgroundPatterns[pageKey]`, tanpa kolom database baru.
   - `resolveEffectivePagePattern` (`src/design/styles/catalog.ts`) menyelesaikan pola & tone efektif tiap halaman (`page` override -> fallback project default) secara konsisten di kanvas pratinjau, ekspor HTML/ZIP, `DESIGN.md`, dan payload MCP (`get_next_design_work`, `get_design_context`, `get_task_design`).
   - `updateDesignSetupTx` mengizinkan pembaruan pola latar (`backgroundPattern`, `backgroundPatternTone`, `backgroundPatternCombo`, `pageBackgroundPatterns`) kapan saja (termasuk saat status `building` atau `done`) tanpa mengganggu penguncian fondasi/gaya utama proyek.
   - `renderBackgroundPatternCss` menerapkan tekstur pola `"neutral"` maupun `"colored"` di belakang kanvas pratinjau, frame halaman, dan showcase melalui `<BackgroundPatternPicker />`, `<PagePatternOverrideControl />`, dan live `postMessage` (`vk-set-pattern` dengan `tone`).

## Konsekuensi

- Pratinjau setup, tab Gaya UI/UX, modal Pratinjau & Kustomisasi, frame kanvas, ekspor HTML/ZIP, `DESIGN.md`, serta MCP `designkit` dan `vibekit` menampilkan aset visual yang persis sama dengan `design/*.zip`.
- Halaman lama atau referensi MCP dengan slug gaya lawas tetap aman di-resolve tanpa crash.
