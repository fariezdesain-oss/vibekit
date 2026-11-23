# Style Showcase & Style Kit — Design Spec

## 1. Maksud dan Alasan
Pemilih gaya UI/UX DesignKit saat ini hanya menampilkan teks ringkasan sehingga pengguna tidak dapat melihat wujud komponen, tombol, ikon, grafik, form, navigasi, maupun geraknya sebelum memilih, dan agen MCP hanya mengandalkan interpretasi teks `visualTraits` yang berisiko menyimpang dari acuan. Solusinya adalah menyatukan spesimen pemilih dan kontrak implementasi agen dalam satu sumber kebenaran: **Style Kit** per gaya.

## 2. Tujuan
- **G1.** Setiap gaya UI/UX (34 gaya awal + 3 gaya tambahan: Material You, Terminal, Manga = 37 total) memiliki sampel spesimen hidup lengkap dengan 13 bagian wajib + 1–3 blok khas gaya.
- **G2.** Palet warna, tipografi, dan mode terang/gelap selalu mengikuti **Fondasi** + override pengguna secara langsung; gaya mengatur bentuk, permukaan, elevasi, dialek ikon, skin grafik, dan gerak.
- **G3.** Hasil rancangan agen memakai Style Kit yang sama (`<style id="vk-kit">` disuntik otomatis oleh `renderFrameHtml`), sehingga tombol, kartu, form, ikon, grafik, dan transisi identik dengan sampel acuan.
- **G4.** Seluruh kontrol interaktif (hover, active/press, focus-visible, tab radio, akordeon `<details>`, switch, slider, tooltip grafik) murni CSS dengan transisi profesional 120–360 ms (atau `steps()` pada Pixel Art) dan patuh `prefers-reduced-motion: reduce`.
- **G5.** Anti AI slop ditegakkan secara struktural di sampel, kontrak MCP, dan lint `L22`–`L26`.

## 3. Non-Goal & Anti-Goal
- **Non-Goal:** Tidak membuat landing page produk fiktif; tidak menambah JavaScript pada halaman agen (sanitizer HTML tetap tanpa `<script>`); tidak mengubah skema database (`design_projects.ui_style` bertipe `text`); tidak ada fitur perbandingan dua gaya berdampingan.
- **Anti-Goal:** 34–37 gaya terasa seragam hanya beda warna/radius; angka/testimoni/logo klien karangan; blur/glow/animasi loop berlebihan; ikon generik dari satu set yang sama.

## 4. Arsitektur & Keputusan Kunci
- **Style Kit (`src/design/styles/kit/*`):** CSS komponen dasar memakai `:where()` (spesifisitas 0 agar kompatibel dengan halaman lama), token gerak (`motion.ts`), 24 glif dalam 9 dialek ikon asli (`icons.ts`), 5 jenis grafik dengan kontras segmen >= 3:1 (`charts.ts`), komposer 13 bagian spesimen (`showcase.ts`), serta validator konformasi (`conformance.ts`).
- **UI Pemilih Gaya:** Daftar bernomor kiri dengan pencarian, filter 10 kategori, dan navigasi keyboard (`ArrowUp`, `ArrowDown`, `Home`, `End`) + stage pratinjau hidup di kanan (`iframe sandbox="allow-scripts"` tanpa `allow-same-origin`) dengan toggle Desktop/Mobile, loncat bagian, dan update live token via `postMessage` (`vk-set-vars`).
- **Kontrak MCP & Lint:** `get_design_context` dan `get_next_design_work` mengirimkan kontrak kelas kit, `icon_library` (24 glif), `chart_snippets` (5 jenis), `dials` (ENERGY/RHYTHM/MOTION), `rationale` satu kalimat (R-31), serta resource `vibekit://project/{id}/design/style-reference`. `DESIGN.md` memuat bagian `## Style Kit` dan `export.zip` menyertakan `style-reference.html`. Lint `L22`–`L26` bertipe warning memeriksa kepatuhan kelas kit, gerak, dialek SVG, anti-slop, dan batas efek (maks. 2 `backdrop-filter`/glow).

