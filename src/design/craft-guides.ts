import { MOTION_REACT_BLUEPRINT_MD } from "@/design/motion/react-primitives-guide";

export const CRAFT_GUIDE_TOPICS = [
  "typography",
  "color",
  "layout",
  "motion",
  "copy",
  "a11y",
  "surfaces",
  "webgl-3d",
] as const;

export type CraftGuideTopic = (typeof CRAFT_GUIDE_TOPICS)[number];

export const CRAFT_GUIDE_URI_PREFIX = "vibekit://designkit/craft-guides/";

export function isCraftGuideTopic(value: string): value is CraftGuideTopic {
  return (CRAFT_GUIDE_TOPICS as readonly string[]).includes(value);
}

export function listCraftGuideResourceUris(): Record<CraftGuideTopic, string> {
  return {
    typography: `${CRAFT_GUIDE_URI_PREFIX}typography`,
    color: `${CRAFT_GUIDE_URI_PREFIX}color`,
    layout: `${CRAFT_GUIDE_URI_PREFIX}layout`,
    motion: `${CRAFT_GUIDE_URI_PREFIX}motion`,
    copy: `${CRAFT_GUIDE_URI_PREFIX}copy`,
    a11y: `${CRAFT_GUIDE_URI_PREFIX}a11y`,
    surfaces: `${CRAFT_GUIDE_URI_PREFIX}surfaces`,
    "webgl-3d": `${CRAFT_GUIDE_URI_PREFIX}webgl-3d`,
  };
}

const GUIDE_DOCS: Record<CraftGuideTopic, string> = {
  typography: `# Panduan Craft: Tipografi & Keterbacaan

1. **Tepat satu \`<h1>\` tanpa level melompat (\`L10\`):** Gunakan satu \`<h1>\` sebagai judul halaman, diikuti \`<h2>\` dan \`<h3>\` secara berurutan.
2. **Ukuran & Ritme Baca (\`L14\`, \`L28\`):** Minimal \`14px\`–\`16px\` untuk teks isi dan minimal \`12px\` untuk label; jaga lebar kolom teks panjang \`<= 68ch\` (\`max-width: 65ch\`) dengan \`line-height >= 1.5\`.
3. **Hindari Klise Tipografi AI:** Jangan memakai font monospace berukuran besar hanya untuk gaya "terminal" dekoratif, dan hindari label huruf kapital semua dengan \`letter-spacing\` ekstrem (\`FEATURES\`, \`HOW IT WORKS\`).
4. **Pemilihan Font:** Pilih pasangan Google Fonts kurasi DesignKit sesuai karakter merek (\`display\`, \`body\`, \`mono\`) melalui \`save_design_plan\`, bukan default generik tanpa alasan.`,

  color: `# Panduan Craft: Sistem Warna & Kontras

1. **Disiplin Palet (\`R-29\`):** Batasi palet aktif ke 2–3 warna inti + 1 aksen terarah menggunakan token \`var(--vk-color-*)\`; warna netral (putih, abu bernuansa, gelap) menjadi tulang punggung permukaan.
2. **Tinted Neutrals (Impeccable):** Hindari abu-abu datar kusam tanpa karakter pada Mode Bebas; beri sedikit nuansa warna merek pada latar netral atau pakai palet dari \`custom_palette\`.
3. **Kontras WCAG AA (\`L19\`, \`R-25\`):** Teks normal wajib kontras \`>= 4.5:1\`, teks besar (\`18px+\`) \`>= 3:1\`, serta batas tombol/input dan status fokus \`>= 3:1\`. Jangan menaruh teks terang langsung di atas gradien cerah tanpa blok solid atau scrim.
4. **Mode Bebas (\`L38\`):** Dilarang memakai gradien biru-ungu / ungu-cyan default AI sebagai latar utama kecuali memang bagian dari \`custom_palette\` proyek.`,

  layout: `# Panduan Craft: Tata Letak, Ritme, & Anti-Template

1. **Satu Titik Fokus per Layar:** Setiap viewport memiliki satu elemen utama yang paling menonjol; elemen pendukung mengalah kepadanya.
2. **Dilarang Kartu Bersarang (\`L33\`):** Jangan memasukkan kartu di dalam kartu lain. Pisahkan kelompok isi di dalam kartu memakai spasi terstruktur, judul bagian, atau garis pemisah halus.
3. **Bebas Ornamen Klise (\`L34\`, \`L35\`):** Jangan memasang garis warna vertikal tebal di sisi kiri kartu hanya sebagai dekorasi, jangan menaruh badge pil kecil di atas \`<h1>\` yang mengulang isi judul, dan jangan memakai titik berdenyut tanpa status live nyata.
4. **Anti-Template Kloning:** Hindari urutan kaku *Hero + 3 kartu fitur identik + 3 kolom harga paksa + activity feed fiktif*. Sesuaikan susunan blok dengan kebutuhan nyata layar di PRD.
5. **Responsif 3 Rentang (\`L32\`):** Layout web wajib tetap rapi pada Desktop \`1440px\`, Tablet \`768px\`, dan Ponsel \`390px\` memakai \`@media\` atau \`grid-template-columns: repeat(auto-fit, minmax(...))\` tanpa overflow horizontal.`,

  motion: `# Panduan Craft: Disiplin Gerak & Mikro-Interaksi

1. **Durasi & Kurva Aman (\`L23\`, \`L29\`):** Gunakan durasi \`120ms\`–\`360ms\` dengan kurva easing bermakna (overshoot \`<= 1.15\`). Dilarang memakai \`transition: all\` atau menganimasikan properti pemacu reflow (\`width\`, \`height\`, \`letter-spacing\`, \`top\`, \`left\`).
2. **Hanya \`transform\` & \`opacity\`:** Pastikan animasi hover/enter hanya menyentuh properti ramah GPU dan membungkus efek hover transform dalam \`@media (hover: hover) and (pointer: fine)\`.
3. **Hormati Pengguna:** Wajib menyertakan blok \`@media (prefers-reduced-motion: reduce)\` bila mendefinisikan \`@keyframes\`, serta melarang loop tak berujung di luar spinner loading nyata.
${MOTION_REACT_BLUEPRINT_MD}`,

  copy: `# Panduan Craft: Copywriting, Kejujuran Data, & State UI

1. **Hard Ban Copy (\`L11\`, \`L25\`):**
   - Nol \`lorem ipsum\` atau teks dummy.
   - Nol karakter em dash (\`—\`); ganti dengan koma, titik, titik dua, atau tanda kurung.
   - Nol klaim kepercayaan atau angka statistik karangan (\`10K+ pengguna\`, \`99.9% uptime\`, \`SOC 2\`, \`ISO 27001\`, \`#1\`).
2. **Anti Data Fiktif (\`L36\`):** Dilarang mengisi tabel, ulasan, atau profil contoh dengan nama klise seperti \`John Doe\`, \`Sarah Chen\`, \`Acme Corp\`, atau \`johndoe@example.com\`. Gunakan contoh domain nyata lokal atau penanda jujur \`[DATA NYATA]\` (atribut \`placeholder\` formulir tetap diperbolehkan).
3. **CTA & Nada Spesifik:** Ganti CTA generik (\`Mulai Sekarang\`, \`Pelajari Lebih Lanjut\`, \`Get Started\`, \`Learn More\`) dan buzzword (\`revolusioner\`, \`seamless\`, \`canggih\`) dengan label aksi spesifik produk (\`Simpan Transaksi\`, \`Buat Faktur\`).
4. **State Informatif (\`L15\`):** Blok \`data-state="empty|loading|error"\` harus menjelaskan penyebab dan aksi lanjut nyata, bukan teks singkat "Tidak ada data".`,

  a11y: `# Panduan Craft: Aksesibilitas, Kontrol Semantik, & Media

1. **Kontrol Aksi Semantik (\`L18\`):** Semua tombol wajib berupa \`<button type="button|submit">\` atau tautan navigasi \`<a href="#" data-link="page_key">\` dengan state \`:hover\`, \`:active\`, \`:focus-visible\`, dan \`:disabled\`. Dilarang keras memakai \`<div>\` atau \`<span>\` sebagai tombol palsu.
2. **Label & Nama Terbaca (\`L16\`):** Setiap \`<img>\` wajib punya \`alt\`, setiap \`<input>\`/\`<select>\`/\`<textarea>\` terikat \`<label for>\` atau \`aria-label\`, dan tombol ikon wajib memiliki \`aria-label\`.
3. **Dialog CRUD Zero-JS (\`L27\`):** Gunakan \`.vk-modal\` dengan \`aria-labelledby\`, tautan tutup \`#vk-close\`, serta tombol \`Batal\` yang jelas di dalam dialog konfirmasi \`.vk-confirm\`.
4. **Dimensi Media & Sentuh (\`L17\`, \`L37\`):** Beri atribut \`width\` & \`height\` atau \`aspect-ratio\` pada setiap \`<img>\`; jaga area sentuh tombol mobile \`>= 44px\`.`,

  surfaces: `# Panduan Craft: 4 Mode Permukaan (Impeccable) & Design Read

Pilih \`surface_mode\` paling tepat untuk tiap halaman pada \`save_design_plan\`:

1. **\`operate\`** *(Dashboard, Kasir/POS, Inventaris, Admin, CRUD, Pengaturan, Auth)*
   - Prioritaskan kepadatan pemindaian cepat, tabel/daftar dengan kolom penentu di depan, kontrol nyata, dan 0 hero pemasaran tinggi.
   - Otomatis memakai intensitas efek tenang (\`calm\`) agar tidak melelahkan mata saat dipakai harian.
2. **\`persuade\`** *(Landing Page, Beranda Publik, Harga, Halaman Fitur)*
   - Fokus pada narasi produk, satu titik fokus per layar, ritme antar-bagian yang bervariasi, CTA spesifik, dan 0 statistik karangan.
3. **\`read\`** *(Dokumentasi, Artikel, Detail Kebijakan, FAQ Spesifik Produk)*
   - Maksimalkan keterbacaan (\`<= 68ch\`, \`line-height >= 1.5\`), hierarki heading ketat, dan ruang napas yang lapang.
4. **\`experience\`** *(Portofolio, Galeri Visual, Pameran Karya)*
   - Beri panggung utama bagi artefak visual/karya dengan navigasi tenang, dimensi media eksplisit, dan animasi halus bermakna.

**Format Design Read 1 Baris (isi di \`design_read\` saat \`save_design_plan\`):**
\`<jenis produk> untuk <pengguna target>, gaya <nama gaya/arah visual>, dial ENERGY <1-3> / RHYTHM <1-3> / MOTION <1-3>.\``,

  "webgl-3d": `# Panduan Craft: 3D WebGL, Three.js, & Scrollytelling Mewah

Gunakan panduan ini saat merancang proyek dengan \`sandbox_mode="open_sandbox"\` yang memuat \`three\`, \`gsap\`, dan \`lenis\` (atau aset model 3D \`.glb\`).

## A. Geometri Prosedural & Material PBR Mewah
- Bentuk produk ikonik (botol parfum, jam tangan, perangkat keras, arsitektur) memakai \`LatheGeometry\`, \`ExtrudeGeometry\`, atau \`TubeGeometry\` saat file \`.glb\` belum tersedia.
- Gunakan \`MeshPhysicalMaterial\` untuk kaca, cairan amber, keramik, atau logam: \`transmission\`, \`ior\`, \`thickness\`, \`roughness\`, \`metalness\`, dan \`clearcoat\`.
- Pasang pencahayaan studio realistis memakai \`RoomEnvironment\` dan \`PMREMGenerator\` dari \`three/addons/environments/RoomEnvironment.js\` (sudah dipetakan otomatis lewat Import Map \`three/addons/\`).
- Buat tekstur label, monogram, atau ukiran tipografi tajam memakai \`CanvasTexture\` prosedural (\`anisotropy = renderer.capabilities.getMaxAnisotropy()\`).

## B. Memuat Model 3D Eksternal (\`.glb\`) via \`vk-asset://\`
- Impor loader melalui \`import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"\`.
- Panggil \`loader.load("vk-asset://<slug>", (gltf) => { ... })\`. Open Sandbox otomatis mengganti \`vk-asset://\` menjadi \`data:model/gltf-binary;base64,...\` dan mengizinkan \`connect-src data: blob:\`.
- Normalisasi skala dan titik tengah model menggunakan \`new THREE.Box3().setFromObject(gltf.scene)\` sebelum memasang animasi scroll.

## C. Koreografi Scroll 3D (\`gsap\` + \`ScrollTrigger\` + \`lenis\`)
- Sinkronkan Lenis dan GSAP ScrollTrigger: \`lenis.on("scroll", ScrollTrigger.update)\` dan hubungkan \`gsap.ticker.add((time) => lenis.raf(time * 1000))\` dengan \`gsap.ticker.lagSmoothing(0)\`.
- Simpan progres scroll di ref mutable (\`scrollState.current\`) yang diupdate oleh \`ScrollTrigger\` \`scrub\`, lalu baca nilai tersebut di dalam loop \`requestAnimationFrame\` Three.js untuk menggerakkan posisi kamera, \`lookAt\`, rotasi objek, dan intensitas lampu.
- **Dilarang** memanggil \`setState\` React di setiap frame \`requestAnimationFrame\` atau event \`scroll\`.

## D. Disiplin GPU & Aksesibilitas
- Batasi resolusi render: \`renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))\`.
- Jeda loop \`requestAnimationFrame\` saat kanvas keluar viewport (\`IntersectionObserver\`) atau tab tersembunyi (\`document.visibilityState === "hidden"\`).
- Hormati \`window.matchMedia("(prefers-reduced-motion: reduce)")\`: tampilkan pose hero statis tanpa rotasi terus-menerus atau parallax berat.
- Sediakan fallback HTML/kartu deskriptif yang rapi jika inisialisasi konteks WebGL gagal.
- Wajib bersihkan seluruh resource di cleanup \`useEffect\`: batalkan RAF, \`lenis.destroy()\`, \`ScrollTrigger.getAll().forEach((t) => t.kill())\`, serta panggil \`geometry.dispose()\`, \`material.dispose()\`, \`texture.dispose()\`, dan \`renderer.dispose()\`.

## E. Kontrak Dual-Output (Snapshot + Live 3D)
- Setiap halaman 3D wajib mengirim **keduanya**:
  1. \`html\`: snapshot HTML/CSS lengkap (struktur, tipografi, palet warna, komposisi hero/babak) untuk pratinjau kanvas cepat, cetak, dan ekspor statis \`pages/*.html\` (\`script-src 'none'\`).
  2. \`sandbox_code\`: modul TSX/ESM interaktif Three.js + GSAP ScrollTrigger + Lenis untuk pratinjau **Live 3D** di Mode Fokus.

## F. Handoff Produksi Next.js
- Bungkus scene Three.js dalam komponen \`"use client"\` terpisah dan muat lewat \`next/dynamic(() => import("./Scene3D"), { ssr: false })\` agar SSR tidak menyentuh \`window\` / \`WebGLRenderingContext\`.
- Salin model \`.glb\` dari folder ZIP \`assets/<slug>.glb\` ke \`public/models/<slug>.glb\`, lalu ganti URI \`vk-asset://<slug>\` menjadi \`/models/<slug>.glb\` pada kode produksi.`,
};

export function getCraftGuideMarkdown(topic: string): string | null {
  const normalized = topic.trim().toLowerCase();
  if (!isCraftGuideTopic(normalized)) {
    return null;
  }
  return GUIDE_DOCS[normalized];
}
