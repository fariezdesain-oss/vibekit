# ADR 0005: Kemampuan Sanitizer untuk Style Kit dan Showcase Komponen DesignKit

## Status
Accepted

## Konteks
Sebelum membangun fitur Style Kit dan Showcase komponen interaktif di DesignKit, diperlukan verifikasi empiris (*spike*) terhadap kemampuan `sanitizeDesignHtml` dan `sanitizeCssText` di `src/design/sanitize.ts`. Secara khusus, komponen showcase dan micro-interaction membutuhkan:
1. CSS custom property inline (misalnya `--v: 64%`) untuk progress bar, gauge, dan variasi token per elemen.
2. Elemen HTML interaktif tanpa JavaScript (`input[type="range"]`, tab berbasis `input[type="radio"]` + `label[for]`, serta akordion `details`/`summary`).
3. Aturan CSS modern (`@keyframes`, `@media (prefers-reduced-motion: reduce)`, fungsi timing `steps()`, dan `backdrop-filter`).
4. Grafik SVG ringan berbasis `<svg>` dan `<path>` dengan atribut `class` dan `stroke-linecap`, sekaligus memastikan elemen SVG berisiko atau di luar allowlist (`<use>`, `<text>`, `<ellipse>`) tetap diblokir.

Verifikasi dijalankan melalui suite probe `tests/unit/design-kit-sanitizer-probe.test.ts` (`pnpm vitest run tests/unit/design-kit-sanitizer-probe.test.ts`).

## Hasil Probe Sanitizer
Keempat probe pada `tests/unit/design-kit-sanitizer-probe.test.ts` lulus seluruhnya dengan perilaku aktual sebagai berikut:

1. **Inline custom property (`--v: 64%`):**
   - `sanitizeDesignHtml('<div class="bar" style="--v: 64%; color: var(--vk-color-text)">64%</div>')` menghasilkan `sanitized: []`.
   - `csstree.generate` pada `sanitizeInlineStyle` mempertahankan deklarasi custom property (`--v: 64%`), sementara properti CSS standar diserialisasi padat (`color:var(--vk-color-text)`).
2. **Kontrol interaktif HTML (`input[type=range]`, `radio` + `label`, `details`/`summary`):**
   - Seluruh tag (`input`, `label`, `details`, `summary`) dan atribut (`checked`, `min`, `max`, `step`, `type`, `name`, `for`) lolos utuh dengan `sanitized: []`.
3. **Animasi & efek CSS modern (`@keyframes`, `@media prefers-reduced-motion`, `steps()`, `backdrop-filter`):**
   - `sanitizeCssText` mempertahankan `@keyframes`, `prefers-reduced-motion`, `steps(4, end)`, dan `backdrop-filter: blur(12px)` dengan `counts.size === 0` (tidak ada item yang dihapus).
4. **Elemen & atribut SVG (`<svg>`, `<path>` vs `<use>`, `<text>`, `<ellipse>`):**
   - `<svg>` dan `<path>` beserta atribut `class` dan `stroke-linecap` dipertahankan utuh.
   - `<use>`, `<text>`, dan `<ellipse>` dihapus dari output HTML dan dicatat pada `result.sanitized` (`<use>: 1`, `<text>: 1`, `<ellipse>: 1`).

## Keputusan
1. **Tidak Mengubah `src/design/sanitize.ts` pada Tahap Ini:**
   - Karena seluruh primitif yang dibutuhkan Style Kit & Showcase sudah lolos melalui allowlist dan AST walker `css-tree` eksisting tanpa hambatan, implementasi sanitizer produksi tidak dimodifikasi.
2. **Kebijakan Inline Custom Property:**
   - Apabila di masa depan ditemukan custom property inline yang terhapus atau rusak oleh `sanitizeInlineStyle`, perubahan hanya boleh mengizinkan custom property aman bernilai numerik/persen dengan prefix `--vk-*` atau `--v`—**tidak pernah** membuka CSS sembarang. Setiap perluasan allowlist wajib disertai vektor regresi XSS baru di `tests/unit/design-sanitize.test.ts`.
3. **Kebijakan SVG untuk Chart dan Donut (Tanpa `<text>` / `<ellipse>` / `<use>`):**
   - Allowlist SVG di `src/design/sanitize.ts` **tidak** diperluas untuk `<text>`, `<ellipse>`, maupun `<use>`.
   - Komponen chart/donut/sparkline pada Style Kit & Showcase wajib dibangun menggunakan elemen SVG yang sudah diizinkan (`<path>`, `<rect>`, `<circle>`, `<line>`, `<polyline>`, `<polygon>`), sedangkan label angka/teks chart dirender sebagai overlay HTML (`<div>` / `<span>`) di atas atau di sekitar `<svg>`.

## Konsekuensi
- Tidak ada modifikasi pada `src/design/sanitize.ts` maupun perubahan skema/migrasi database.
- `tests/unit/design-kit-sanitizer-probe.test.ts` berfungsi sebagai penjaga regresi (*regression guard*) atas kemampuan sanitizer yang diandalkan oleh fitur Style Kit & Showcase.
- Prompt dan renderer komponen Style Kit wajib menghindari `<text>`, `<ellipse>`, dan `<use>` di dalam `<svg>` serta memakai overlay HTML untuk label visualisasi data.
- Implementasi penuh mencakup 37 gaya UI/UX (`35. Material You`, `36. Terminal`, `37. Manga` ditambahkan di atas 34 gaya awal), 9 dialek ikon, 5 jenis grafik berskin, stage spesimen 13 bagian di `StyleShowcaseStage`, kontrak `ui_style.kit` & resource `design/style-reference` pada MCP, aturan lint `L22`–`L26`, serta akses `"Acuan gaya"` dari kanvas workspace.
