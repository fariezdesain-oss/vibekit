# ADR 0006: Style DNA Parametrik, Efek Profesional, dan Pola Modal CRUD

- **Status:** Disetujui (2026-11-22)
- **Terkait:** [ADR 0005](0005-style-kit-and-showcase.md), `src/design/styles/kit/*`, `src/design/sanitize.ts`, `src/design/inspector-script.ts`

## Konteks

Pada Style Kit v1, 37 gaya UI/UX sudah memiliki katalog, dial, dan 10 file skin. Namun audit empiris terhadap hasil render v1 menemukan:

1. **42% deklarasi `skinCss` terduplikasi** lintas >= 2 gaya, sementara komponen inti seperti `.vk-table`, `.vk-switch`, `.vk-check`, `.vk-nav`, `.vk-sidebar`, `.vk-pagination`, `.vk-progress`, `.vk-bar`, `.vk-alert`, `.vk-state`, dan `.vk-tooltip` hanya di-skin oleh 2–7 gaya (sisanya jatuh ke CSS dasar yang identik).
2. **Grafik dan ikon belum terdiferensiasi penuh**: 20 dari 37 gaya berbagi skin grafik `clean`; 7 gaya masing-masing berbagi dialek ikon `line-fine`, `solid`, dan `duotone` secara identik.
3. **Risiko efek terlalu ramai/jank**: kurva spring `cubic-bezier(0.34, 1.56, 0.64, 1)` (overshoot 56%) terlalu kenyal; `.vk-bar` menganimasikan `height` dan `.vk-progress::before` menganimasikan `width`; `kinetic-typography` menganimasikan `letter-spacing`; hover transform aktif di perangkat sentuh.
4. **Belum ada pola modal & form CRUD** yang selaras gaya di dalam batas sanitizer zero-JS DesignKit.

## Keputusan

1. **Arsitektur Style DNA Parametrik (`StyleDna`):**
   - Setiap gaya dari 37 gaya mendeklarasikan `dna: StyleDna` terketik (bentuk/radius, tepi, kedalaman, permukaan, tipografi, densitas, kontrol, gerak, `IconDna`, `ChartDna`, dan resep komposisi).
   - `renderCssVariables` memancarkan variabel `--vk-dna-*` dari `StyleDna`, dan `base.ts` membaca variabel DNA untuk seluruh komponen kunci. `skinCss` dipangkas menjadi *tell struktural* spesifik gaya sehingga rasio deklarasi berbagi turun ke <= 15%.
   - Engine ikon (`icons.ts`), grafik (`charts.ts`), dan gerak (`motion.ts`) membaca `IconDna`, `ChartDna`, dan `MotionDna` sehingga 37 gaya menghasilkan 37 sidik jari unik.
2. **Guardrail Efek Profesional ("Calm Pro"):**
   - Properti animasi dibatasi ke `transform`, `opacity`, `color`, `background-color`, `border-color`, `box-shadow` (`.vk-bar` pakai `scaleY`, `.vk-progress::before` pakai `scaleX`).
   - Tangga durasi tunggal (`80 / 120-160 / 180-240 / 280-360 ms`) dan 6 kurva easing bernama (overshoot maksimum `1.15`).
   - Hover transform dibungkus `@media (hover: hover) and (pointer: fine)`.
   - Opsi `effectLevel` (`calm | balanced | expressive`) disimpan di `tokens_override` (JSON yang sudah ada, tanpa migrasi DB), default `balanced` dan diturunkan ke `calm` untuk halaman data padat.
3. **Modal & Form CRUD Zero-JS (`:target`) + Dukungan Inspector:**
   - Sanitizer DesignKit tidak mengizinkan `<dialog>` atau `popover*`, namun mengizinkan `id`, `href="#..."`, `aria-*`, `data-*`, serta CSS `:target`, `:has()`, `@keyframes`, `@media`.
   - Modal CRUD memakai pola `<a href="#modal-...">` (buka) dan `<a href="#vk-close">` (tutup pada backdrop dan tombol Tutup) dengan panel `role="dialog" aria-modal="true" aria-labelledby="..."`, otomatis menjadi bottom sheet di mobile.
   - `inspector-script.ts` tidak memblokir (`preventDefault`) tautan `#modal-*` saat mode preview dan menangani tombol `Escape` untuk menutup modal `:target` aktif. Pada ekspor HTML statis (`script-src 'none'`), modal ditutup via tombol Tutup atau backdrop; kontrak MCP mewajibkan dialog aksesibel penuh (focus trap + Esc) saat implementasi kode produksi.
4. **Allowlist SVG `stroke-dasharray`:**
   - Menambahkan atribut presentasi `stroke-dasharray` pada elemen bentuk SVG (`path`, `circle`, `rect`, `line`, `polyline`, `polygon`) di `src/design/sanitize.ts` dengan validasi regex ketat (`none` atau daftar angka/persen) agar grafik/ikon garis putus dan sketsa dapat dirender tanpa membuka vektor XSS.

## Konsekuensi

- Gerbang keunikan otomatis (`tests/unit/style-dna-uniqueness.test.ts`) memverifikasi tidak ada pasangan gaya yang identik pada komponen, ikon, grafik, maupun gerak.
- Semua selektor Style Kit tetap zero-specificity (`:where(...)`), kompatibel mundur dengan halaman yang sudah disimpan di v1.
- `STYLE_KIT_VERSION` dinaikkan ke `"2.0.0"`.
