import { getCleanModernSkinCss } from "@/design/styles/kit/skins/clean-modern";
import { getExpressiveBoldSkinCss } from "@/design/styles/kit/skins/expressive-bold";
import { getRetroFuturisticSkinCss } from "@/design/styles/kit/skins/retro-futuristic";
import { getTranslucentFluidSkinCss } from "@/design/styles/kit/skins/translucent-fluid";
import type { StyleKitSpec } from "@/design/styles/kit/types";

export const STYLE_KIT_VERSION = "1.0.0";

const EASE_CALM = "cubic-bezier(0.2, 0, 0, 1)";
const EASE_STANDARD = "cubic-bezier(0.22, 1, 0.36, 1)";
const EASE_SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)";
const EASE_SNAPPY = "cubic-bezier(0.16, 1, 0.3, 1)";
const EASE_PIXEL = "steps(4, end)";

export const STYLE_KIT_SPECS: readonly StyleKitSpec[] = [
  {
    slug: "minimalism",
    dials: { energy: 1, rhythm: 1, motion: 1 },
    iconDialect: "line-fine",
    motion: {
      fastMs: 120,
      baseMs: 160,
      slowMs: 220,
      ease: EASE_CALM,
      enter: "fade",
    },
    rationale: {
      color:
        "Palet mengikuti warna fondasi dengan satu warna utama agar ruang kosong tetap dominan.",
      type:
        "Judul dan isi memakai pasangan huruf fondasi dengan rasio ukuran jernih tanpa ornamen.",
      icon:
        "Garis halus 1.5px menjaga ikon tetap ringan dan tidak menyaingi teks utama.",
      depth:
        "Pemisahan komponen mengandalkan border 1px tipis dan bayangan sangat rendah.",
      motion:
        "Transisi pudar singkat antara 120ms dan 220ms menjaga fokus tanpa mengganggu pembacaan.",
    },
    skinCss: getCleanModernSkinCss("minimalism"),
    signatureBlocks: ["skala-ruang-kosong", "satu-cta-primer"],
  },
  {
    slug: "flat-design",
    dials: { energy: 1, rhythm: 2, motion: 1 },
    iconDialect: "solid",
    motion: {
      fastMs: 120,
      baseMs: 140,
      slowMs: 180,
      ease: "ease-out",
      enter: "none",
    },
    rationale: {
      color:
        "Blok warna solid dari fondasi memisahkan bagian halaman tanpa gradien maupun kilau.",
      type:
        "Hierarki mengandalkan ukuran dan bobot huruf fondasi di atas bidang datar.",
      icon:
        "Bentuk terisi penuh selaras dengan permukaan 2D yang rata dan tegas.",
      depth:
        "Semua kartu dan tombol memakai elevasi nol tanpa drop shadow sama sekali.",
      motion:
        "Perubahan status berlangsung langsung tanpa animasi masuk agar terasa cepat dan lugas.",
    },
    skinCss: "",
    signatureBlocks: ["ubin-blok-solid"],
  },
  {
    slug: "flat-2-0",
    dials: { energy: 1, rhythm: 2, motion: 2 },
    iconDialect: "solid",
    motion: {
      fastMs: 140,
      baseMs: 180,
      slowMs: 240,
      ease: EASE_STANDARD,
      enter: "fade",
    },
    rationale: {
      color:
        "Warna fondasi dipadukan perbedaan permukaan tipis untuk menandai area interaktif.",
      type:
        "Keterbacaan dibangun dari kontras bobot judul dan teks isi fondasi yang rapi.",
      icon:
        "Ikon solid sederhana memberi penanda visual cepat pada tombol dan navigasi.",
      depth:
        "Elevasi mikro satu tingkat membedakan kartu aktif dari latar dasar.",
      motion:
        "Angkatan kecil saat hover memberi umpan balik klik tanpa memperlambat alur kerja.",
    },
    skinCss: "",
    signatureBlocks: ["tingkat-elevasi-mikro"],
  },
  {
    slug: "swiss-typographic",
    dials: { energy: 2, rhythm: 3, motion: 1 },
    iconDialect: "line-fine",
    motion: {
      fastMs: 120,
      baseMs: 150,
      slowMs: 200,
      ease: EASE_CALM,
      enter: "none",
    },
    rationale: {
      color:
        "Kontras tegas antara warna teks fondasi dan aksen terfokus menegaskan struktur grid.",
      type:
        "Skala judul besar rata kiri dan indeks angka menjadi tulang punggung komposisi halaman.",
      icon:
        "Garis tipis seragam selaras dengan garis aturan 1px pada grid 12 kolom.",
      depth:
        "Bidang datar berbatas garis tegas menggantikan bayangan agar presisi cetak terjaga.",
      motion:
        "Perpindahan instan dan penanda fokus tajam menjaga disiplin tata letak poster Swiss.",
    },
    skinCss: "",
    signatureBlocks: ["grid-12-kolom", "indeks-angka-besar"],
  },
  {
    slug: "skeuomorphism",
    dials: { energy: 2, rhythm: 2, motion: 2 },
    iconDialect: "emboss",
    motion: {
      fastMs: 140,
      baseMs: 200,
      slowMs: 280,
      ease: EASE_STANDARD,
      enter: "rise",
    },
    rationale: {
      color:
        "Warna permukaan fondasi dipadukan sorotan tepi atas dan bayangan bawah agar terasa fisik.",
      type:
        "Huruf fondasi diberi kontras kuat agar tetap jelas di atas panel berbingkai ganda.",
      icon:
        "Gaya emboss meniru lekukan tombol instrumen nyata agar selaras dengan bezel panel.",
      depth:
        "Kombinasi highlight inset atas dan bayangan luar menciptakan kesan tebal dan taktil.",
      motion:
        "Tombol bergerak naik atau tertekan ke bawah menyerupai mekanisme sakelar fisik.",
    },
    skinCss: "",
    signatureBlocks: ["knob-dial-kontrol", "sakelar-fisik"],
  },
  {
    slug: "neumorphism",
    dials: { energy: 1, rhythm: 1, motion: 2 },
    iconDialect: "emboss",
    motion: {
      fastMs: 150,
      baseMs: 210,
      slowMs: 280,
      ease: EASE_STANDARD,
      enter: "fade",
    },
    rationale: {
      color:
        "Permukaan memakai warna dasar fondasi yang seragam dengan latar untuk efek timbul lembut.",
      type:
        "Teks utama menjaga rasio kontras tinggi agar mudah dibaca di atas permukaan lunak.",
      icon:
        "Ikon beraksen timbul menyatu dengan tombol dan toggle yang tampak dicetak dari bahan sama.",
      depth:
        "Dua bayangan berlawanan arah membentuk tonjolan keluar dan cekungan masuk pada input.",
      motion:
        "Transisi bertahap mengubah elemen timbul menjadi cekung saat ditekan.",
    },
    skinCss: "",
    signatureBlocks: ["input-tenggelam", "toggle-tertekan"],
  },
  {
    slug: "glassmorphism",
    dials: { energy: 2, rhythm: 2, motion: 2 },
    iconDialect: "duotone",
    motion: {
      fastMs: 150,
      baseMs: 220,
      slowMs: 300,
      ease: EASE_STANDARD,
      enter: "rise",
    },
    rationale: {
      color:
        "Lapisan kaca memakai tint transparan dari warna permukaan fondasi di atas latar beraksen.",
      type:
        "Tipografi fondasi tetap tajam di atas panel tembus pandang berkat kontras warna teks penuh.",
      icon:
        "Ikon duotone memadukan garis tegas dan isian semi-transparan selaras dengan panel kaca.",
      depth:
        "Efek blur dibatasi maksimal pada dua permukaan utama agar keterbacaan dan kinerja tetap terjaga.",
      motion:
        "Kenaikan lembut dan penguatan garis tepi cahaya memberi umpan balik saat panel disentuh.",
    },
    skinCss: getTranslucentFluidSkinCss("glassmorphism"),
    signatureBlocks: ["kartu-kaca-berlapis"],
  },
  {
    slug: "claymorphism",
    dials: { energy: 2, rhythm: 2, motion: 3 },
    iconDialect: "emboss",
    motion: {
      fastMs: 160,
      baseMs: 240,
      slowMs: 340,
      ease: EASE_SPRING,
      enter: "pop",
    },
    rationale: {
      color:
        "Warna fondasi tampil lebih empuk lewat sorotan dalam terang dan bayangan luar lembut.",
      type:
        "Huruf fondasi berpadu ruang longgar di dalam kartu beradius besar agar terasa ramah.",
      icon:
        "Ikon bervolume emboss serasi dengan chip dan avatar inisial yang tampak menggembung.",
      depth:
        "Sudut membulat besar dan dua bayangan dalam membangun kesan gumpalan tiga dimensi ringan.",
      motion:
        "Gerak memantul terkendali memberi karakter kenyal saat tombol dan chip ditekan.",
    },
    skinCss: "",
    signatureBlocks: ["chip-menggembung", "avatar-inisial-clay"],
  },
  {
    slug: "liquid-glass",
    dials: { energy: 3, rhythm: 2, motion: 3 },
    iconDialect: "duotone",
    motion: {
      fastMs: 160,
      baseMs: 250,
      slowMs: 360,
      ease: EASE_SPRING,
      enter: "rise",
    },
    rationale: {
      color:
        "Tint warna primer dan aksen fondasi membentuk sorotan cair di balik panel kaca.",
      type:
        "Tipografi bersih menjaga isi tetap jernih di dalam kapsul navigasi berkilau.",
      icon:
        "Ikon duotone memberi aksen dua nada yang seimbang dengan pantulan specular.",
      depth:
        "Efek blur dibatasi maksimal pada dua permukaan agar tepi kapsul tetap ringan dirender.",
      motion:
        "Transisi meluncur dan skala tipis menciptakan perpindahan antarstatus yang cair.",
    },
    skinCss: "",
    signatureBlocks: ["nav-kapsul-specular", "transisi-morf"],
  },
  {
    slug: "brutalism",
    dials: { energy: 3, rhythm: 3, motion: 1 },
    iconDialect: "line-bold",
    motion: {
      fastMs: 120,
      baseMs: 140,
      slowMs: 180,
      ease: "linear",
      enter: "none",
    },
    rationale: {
      color:
        "Warna dasar dan warna teks fondasi dipertemukan langsung tanpa gradasi pelembut.",
      type:
        "Judul dan label tampil blak-blakan memakai huruf fondasi dengan garis pembatas tebal.",
      icon:
        "Garis tebal berujung tegas mengimbangi border kotak 2px hingga 3px.",
      depth:
        "Sudut siku 0px dan blok berimpitan meniadakan bayangan kabur demi kesan mentah.",
      motion:
        "Pergeseran blok seketika tanpa pelambatan menegaskan sikap langsung gaya brutalist.",
    },
    skinCss: "",
    signatureBlocks: ["blok-tabrakan", "garis-tebal-mentah"],
  },
  {
    slug: "neubrutalism",
    dials: { energy: 3, rhythm: 2, motion: 2 },
    iconDialect: "line-bold",
    motion: {
      fastMs: 120,
      baseMs: 160,
      slowMs: 220,
      ease: EASE_SNAPPY,
      enter: "slide",
    },
    rationale: {
      color:
        "Warna cerah fondasi dibingkai garis warna teks utama agar kontras tetap tinggi.",
      type:
        "Bobot huruf tegas memisahkan judul stiker, angka ringkasan, dan teks aksi.",
      icon:
        "Ikon garis tebal berpadu rapi dengan border 2px pada kartu dan tombol.",
      depth:
        "Bayangan keras tanpa blur memberi elevasi grafis yang terukur pada setiap blok.",
      motion:
        "Tombol bergeser menutup offset bayangan saat ditekan untuk umpan balik mekanis.",
    },
    skinCss: getExpressiveBoldSkinCss("neubrutalism"),
    signatureBlocks: ["stiker-badge", "bayangan-keras-offset"],
  },
  {
    slug: "maximalism",
    dials: { energy: 3, rhythm: 3, motion: 3 },
    iconDialect: "duotone",
    motion: {
      fastMs: 150,
      baseMs: 220,
      slowMs: 320,
      ease: EASE_SPRING,
      enter: "pop",
    },
    rationale: {
      color:
        "Warna primer dan aksen fondasi dipakai serempak pada pita sorotan, tag, dan angka besar.",
      type:
        "Kontras skala antara angka raksasa dan label padat memandu mata melintasi banyak informasi.",
      icon:
        "Ikon duotone memberi detail dua lapis yang seimbang dengan komposisi padat.",
      depth:
        "Kartu berlapis berborder ganda memisahkan kelompok data di dalam layar yang kaya elemen.",
      motion:
        "Masuk bertahap dengan dorongan skala ringan menonjolkan blok prioritas saat tampil.",
    },
    skinCss: "",
    signatureBlocks: ["blok-bertumpuk", "angka-raksasa"],
  },
  {
    slug: "retro-y2k",
    dials: { energy: 3, rhythm: 2, motion: 2 },
    iconDialect: "emboss",
    motion: {
      fastMs: 140,
      baseMs: 190,
      slowMs: 260,
      ease: EASE_STANDARD,
      enter: "slide",
    },
    rationale: {
      color:
        "Warna fondasi diberi bingkai perak dan kilau atas agar bernuansa portal awal tahun 2000.",
      type:
        "Label monospace dan judul padat memisahkan bar status sistem dari isi halaman.",
      icon:
        "Ikon emboss menyerupai tombol perangkat lunak klasik dengan sorotan atas tipis.",
      depth:
        "Bevel ganda dan highlight inset atas memberi dimensi kapsul khas antarmuka Y2K.",
      motion:
        "Pergeseran cepat dan pembalikan kilau inset meniru klik panel kontrol desktop klasik.",
    },
    skinCss: "",
    signatureBlocks: ["bingkai-krom", "bar-status-portal"],
  },
  {
    slug: "cyberpunk-scifi",
    dials: { energy: 3, rhythm: 2, motion: 2 },
    iconDialect: "hud",
    motion: {
      fastMs: 120,
      baseMs: 170,
      slowMs: 250,
      ease: EASE_SNAPPY,
      enter: "slide",
    },
    rationale: {
      color:
        "Mode gelap paksa memadukan permukaan pekat dan garis aksen primer fondasi yang tajam.",
      type:
        "Angka monospace menampilkan metrik teknis secara presisi di dalam panel bersudut kecil.",
      icon:
        "Ikon HUD berpotongan sudut teknis mengikuti bingkai panel instrumen digital.",
      depth:
        "Pendar garis tepi dibatasi hanya pada elemen fokus dan tombol utama agar teks tetap terbaca.",
      motion:
        "Sapuan masuk sekali dengan kurva cepat menandai pembaruan status tanpa loop berulang.",
    },
    skinCss: "",
    signatureBlocks: ["panel-hud-bersudut", "sapuan-masuk-sekali"],
  },
  {
    slug: "vaporwave-synthwave",
    dials: { energy: 3, rhythm: 2, motion: 3 },
    iconDialect: "hud",
    motion: {
      fastMs: 150,
      baseMs: 230,
      slowMs: 340,
      ease: EASE_STANDARD,
      enter: "rise",
    },
    rationale: {
      color:
        "Gradien pita senja dibentuk dari warna primer dan aksen fondasi sebagai identitas atmosfer retro 80-an.",
      type:
        "Judul kontras besar berpasangan dengan label monospace agar navigasi tetap terstruktur.",
      icon:
        "Ikon HUD bergaris tegas menjaga keterbacaan di atas latar gelap bergaris grid.",
      depth:
        "Pendar aksen terkendali memisahkan kartu kontrol dari latar bergrid tanpa menyilaukan mata.",
      motion:
        "Kenaikan lembut bernada sinematik melengkapi transisi kartu dan tombol aksi.",
    },
    skinCss: "",
    signatureBlocks: ["pita-senja-synth", "grid-perspektif"],
  },
  {
    slug: "pixel-art-8bit",
    dials: { energy: 2, rhythm: 2, motion: 2 },
    iconDialect: "pixel",
    motion: {
      fastMs: 120,
      baseMs: 180,
      slowMs: 240,
      ease: EASE_PIXEL,
      enter: "step",
    },
    rationale: {
      color:
        "Blok warna solid dari fondasi menjaga setiap petak dan batas piksel terlihat kontras.",
      type:
        "Font monospace menggantikan huruf melengkung sebagai identitas antarmuka dialog gim 8-bit.",
      icon:
        "Seluruh glif dirender di grid kotak 12x12 tanpa lengkungan halus.",
      depth:
        "Sudut 0px mutlak dan bayangan tangga piksel tanpa blur menciptakan tepi retro yang akurat.",
      motion:
        "Fungsi timing steps() mematahkan gerak menjadi langkah diskret menyerupai frame gim klasik.",
    },
    skinCss: getRetroFuturisticSkinCss("pixel-art-8bit"),
    signatureBlocks: ["bar-hp-xp-berpetak", "transisi-steps"],
  },
  {
    slug: "bauhaus",
    dials: { energy: 2, rhythm: 3, motion: 2 },
    iconDialect: "line-bold",
    motion: {
      fastMs: 130,
      baseMs: 180,
      slowMs: 260,
      ease: EASE_SNAPPY,
      enter: "slide",
    },
    rationale: {
      color:
        "Warna primer dan aksen fondasi mengisi bentuk dasar secara murni tanpa gradasi.",
      type:
        "Tipografi geometris berpadu garis pemisah solid membangun ritme konstruktif.",
      icon:
        "Garis tebal lugas mengulang disiplin bentuk lingkaran, segitiga, dan persegi.",
      depth:
        "Bidang datar berborder 2px dipasangkan bayangan offset tajam hanya saat tombol disorot.",
      motion:
        "Geseran terarah yang ringkas memindahkan perhatian antarblok geometris secara tertib.",
    },
    skinCss: "",
    signatureBlocks: ["komposisi-bentuk-dasar"],
  },
  {
    slug: "bento-grid",
    dials: { energy: 2, rhythm: 3, motion: 2 },
    iconDialect: "solid",
    motion: {
      fastMs: 140,
      baseMs: 190,
      slowMs: 260,
      ease: EASE_STANDARD,
      enter: "rise",
    },
    rationale: {
      color:
        "Perbedaan halus antara surface dan surface-alt fondasi memisahkan ubin tanpa warna berisik.",
      type:
        "Setiap ubin membatasi teks pada satu judul singkat dan satu nilai metrik utama.",
      icon:
        "Ikon solid ringkas menjadi jangkar visual di pojok tiap ubin informasi.",
      depth:
        "Radius besar yang seragam dan bayangan ringan menyatukan ubin berukuran berbeda.",
      motion:
        "Masuk bertahap per ubin membantu mata memindai susunan grid dari kiri ke kanan.",
    },
    skinCss: "",
    signatureBlocks: ["ubin-bento-modular"],
  },
  {
    slug: "material-design",
    dials: { energy: 2, rhythm: 2, motion: 2 },
    iconDialect: "solid",
    motion: {
      fastMs: 140,
      baseMs: 200,
      slowMs: 280,
      ease: EASE_STANDARD,
      enter: "rise",
    },
    rationale: {
      color:
        "Perbedaan permukaan tonal dari palet fondasi memisahkan lapisan navigasi dan konten.",
      type:
        "Label kapsul, chip, dan judul memakai huruf fondasi dengan hierarki bobot yang konsisten.",
      icon:
        "Ikon solid seimbang dengan bentuk tombol kapsul penuh khas sistem komponen modern.",
      depth:
        "Tingkatan elevasi shadow yang terukur membedakan kartu diam, tombol, dan panel mengambang.",
      motion:
        "Efek tekan CSS dan kenaikan elevasi memberi kejelasan status di setiap kontrol.",
    },
    skinCss: "",
    signatureBlocks: ["elevasi-tonal", "riak-tekan-css"],
  },
  {
    slug: "fluent-design",
    dials: { energy: 2, rhythm: 2, motion: 2 },
    iconDialect: "duotone",
    motion: {
      fastMs: 130,
      baseMs: 180,
      slowMs: 250,
      ease: EASE_SNAPPY,
      enter: "fade",
    },
    rationale: {
      color:
        "Permukaan netral fondasi diberi penanda garis aksen kecil pada tab dan menu aktif.",
      type:
        "Kepadatan teks produktivitas diatur dengan ukuran rapi dan jarak konsisten.",
      icon:
        "Ikon duotone memperjelas kelompok perintah di bilah alat tanpa terlihat berat.",
      depth:
        "Lapisan permukaan ringan dengan border 1px dan bayangan rendah menjaga fokus kerja.",
      motion:
        "Sorot tepi tipis muncul cepat saat kursor melintasi tombol dan item daftar.",
    },
    skinCss: "",
    signatureBlocks: ["sorot-reveal-hover"],
  },
  {
    slug: "spatial-ui",
    dials: { energy: 2, rhythm: 2, motion: 3 },
    iconDialect: "duotone",
    motion: {
      fastMs: 160,
      baseMs: 240,
      slowMs: 340,
      ease: EASE_SPRING,
      enter: "rise",
    },
    rationale: {
      color:
        "Permukaan kaca semi-transparan mengambil warna fondasi agar jendela mengambang tetap menyatu.",
      type:
        "Huruf fondasi berjarak lega menjaga keterbacaan di atas bilah kontrol mengambang.",
      icon:
        "Ikon duotone memberi kedalaman dua lapis di dalam tombol kapsul melayang.",
      depth:
        "Efek blur dibatasi maksimal pada dua panel utama sementara jendela lain memakai tint solid.",
      motion:
        "Kemiringan tipis dan pembesaran skala halus saat hover mensimulasikan jarak sumbu Z.",
    },
    skinCss: "",
    signatureBlocks: ["lapisan-kedalaman-z", "bilah-kapsul-melayang"],
  },
  {
    slug: "editorial-magazine",
    dials: { energy: 2, rhythm: 3, motion: 1 },
    iconDialect: "line-fine",
    motion: {
      fastMs: 140,
      baseMs: 190,
      slowMs: 260,
      ease: EASE_CALM,
      enter: "fade",
    },
    rationale: {
      color:
        "Warna teks dan latar fondasi menciptakan kontras cetak bersih dengan aksen hemat.",
      type:
        "Judul display besar, huruf awal menonjol, dan kolom baca longgar menuntun ritme artikel.",
      icon:
        "Garis halus 1.5px menjaga ikon tetap sopan dan tidak mengganggu alur baca.",
      depth:
        "Garis aturan horizontal 1px memisahkan bagian cerita tanpa kartu bayangan tebal.",
      motion:
        "Pudar lambat dan pergeseran kontras lembut menjaga ketenangan halaman publikasi.",
    },
    skinCss: "",
    signatureBlocks: ["huruf-awal-besar", "kutipan-editorial"],
  },
  {
    slug: "dark-mode",
    dials: { energy: 1, rhythm: 1, motion: 1 },
    iconDialect: "line-fine",
    motion: {
      fastMs: 130,
      baseMs: 180,
      slowMs: 240,
      ease: EASE_CALM,
      enter: "fade",
    },
    rationale: {
      color:
        "Mode gelap paksa memetakan palet fondasi ke permukaan bertingkat gelap yang nyaman di mata.",
      type:
        "Kontras teks terjaga pada rasio aman tanpa putih silau di atas permukaan gelap.",
      icon:
        "Garis halus meminimalkan silau visual sehingga ikon tetap tajam di latar gelap.",
      depth:
        "Tingkat kecerahan permukaan dan border tipis membedakan kartu tanpa bayangan pekat berlebihan.",
      motion:
        "Transisi pudar tenang menghindarkan kilatan cahaya mendadak saat berpindah state.",
    },
    skinCss: "",
    signatureBlocks: ["permukaan-bertingkat-gelap"],
  },
  {
    slug: "monochromatic",
    dials: { energy: 1, rhythm: 2, motion: 1 },
    iconDialect: "line-fine",
    motion: {
      fastMs: 130,
      baseMs: 170,
      slowMs: 220,
      ease: EASE_CALM,
      enter: "fade",
    },
    rationale: {
      color:
        "Aksen disatukan ke rona warna primer fondasi agar seluruh halaman berada dalam satu nada.",
      type:
        "Perbedaan ukuran dan ketebalan huruf mengambil alih peran pemisah hierarki visual.",
      icon:
        "Garis halus satu nada menjaga keseragaman tanpa memicu warna tambahan.",
      depth:
        "Gradasi tonal permukaan dan garis batas tipis memisahkan panel secara tenang.",
      motion:
        "Transisi pudar dan perubahan kepekatan nada memberi umpan balik tanpa memecah kesatuan rona.",
    },
    skinCss: "",
    signatureBlocks: ["satu-rona-bertingkat"],
  },
  {
    slug: "high-contrast",
    dials: { energy: 1, rhythm: 1, motion: 1 },
    iconDialect: "line-bold",
    motion: {
      fastMs: 120,
      baseMs: 140,
      slowMs: 180,
      ease: "ease-out",
      enter: "none",
    },
    rationale: {
      color:
        "Latar dan teks dipaksa ke titik kontras maksimum sambil mempertahankan warna primer fondasi.",
      type:
        "Bobot huruf jelas dan ukuran stabil memprioritaskan keterbacaan bagi semua pengguna.",
      icon:
        "Garis tebal memastikan setiap simbol kontrol terbaca cepat pada ukuran kecil sekalipun.",
      depth:
        "Border 2px di setiap kartu, input, dan tombol menggantikan bayangan kabur.",
      motion:
        "Cincin fokus 3px tampil instan tanpa animasi masuk agar navigasi papan ketik selalu pasti.",
    },
    skinCss: "",
    signatureBlocks: ["cincin-fokus-3px", "batas-kontras-maksimum"],
  },
  {
    slug: "aurora-mesh-gradient",
    dials: { energy: 3, rhythm: 2, motion: 2 },
    iconDialect: "duotone",
    motion: {
      fastMs: 150,
      baseMs: 220,
      slowMs: 320,
      ease: EASE_STANDARD,
      enter: "rise",
    },
    rationale: {
      color:
        "Latar mesh radial statis memakai warna primer dan aksen fondasi sebagai panggung kartu solid.",
      type:
        "Teks utama diletakkan di dalam kartu berlatar solid agar rasio kontras tetap aman.",
      icon:
        "Ikon duotone menyambungkan warna aksen latar ke dalam kontrol kartu.",
      depth:
        "Pemisahan jelas antara latar bergradasi dan permukaan kartu menjaga hierarki tetap rapi.",
      motion:
        "Pergeseran sorot ringan hanya aktif saat hover sehingga latar tidak beranimasi terus-menerus.",
    },
    skinCss: "",
    signatureBlocks: ["latar-mesh-statis"],
  },
  {
    slug: "organic-hand-drawn",
    dials: { energy: 2, rhythm: 3, motion: 2 },
    iconDialect: "hand",
    motion: {
      fastMs: 140,
      baseMs: 200,
      slowMs: 280,
      ease: EASE_SPRING,
      enter: "rise",
    },
    rationale: {
      color:
        "Warna hangat atau cerah fondasi dipadukan garis tepi warna teks menyerupai tinta pena.",
      type:
        "Judul fondasi disandingkan garis bawah SVG bergelombang untuk aksen personal.",
      icon:
        "Ikon bergaya sketsa tangan membawa lekukan tak seragam yang selaras dengan tepi asimetris.",
      depth:
        "Sudut radius asimetris dan bayangan offset tipis meniru potongan kertas catatan tempel.",
      motion:
        "Ayunan kecil saat hover memberi kesan kartu kertas yang ringan disentuh.",
    },
    skinCss: "",
    signatureBlocks: ["garis-bawah-svg", "tepi-sketsa-asimetris"],
  },
  {
    slug: "corporate-memphis",
    dials: { energy: 2, rhythm: 3, motion: 2 },
    iconDialect: "solid",
    motion: {
      fastMs: 140,
      baseMs: 200,
      slowMs: 280,
      ease: EASE_SPRING,
      enter: "pop",
    },
    rationale: {
      color:
        "Blok warna datar primer dan aksen fondasi mengisi bentuk geometris ceria tanpa bayangan gelap.",
      type:
        "Judul tegas berpasangan tombol pil besar menciptakan nada komunikasi produk yang ramah.",
      icon:
        "Ikon solid sederhana menyatu dengan ilustrasi vektor datar berbasis primitif geometris.",
      depth:
        "Radius besar 16px hingga 26px dan perbedaan warna bidang memisahkan kartu secara ringan.",
      motion:
        "Pengembangan ringan saat tombol disorot membuat interaksi terasa ekspresif namun terkendali.",
    },
    skinCss: "",
    signatureBlocks: ["bentuk-geometris-abstrak"],
  },
  {
    slug: "isometric-3d",
    dials: { energy: 2, rhythm: 2, motion: 2 },
    iconDialect: "iso",
    motion: {
      fastMs: 130,
      baseMs: 180,
      slowMs: 250,
      ease: EASE_STANDARD,
      enter: "rise",
    },
    rationale: {
      color:
        "Warna fondasi dipetakan ke sisi atas terang dan sisi bawah gelap untuk kesan volume tiga dimensi.",
      type:
        "Tipografi bersih menjaga label metrik tetap datar dan mudah dibaca di atas kartu bervolume.",
      icon:
        "Ikon proyeksi isometrik menegaskan perspektif 30 derajat yang konsisten dengan ubin.",
      depth:
        "Tepi bawah tebal 4px hingga 6px memunculkan ketinggian fisik pada kartu dan tombol.",
      motion:
        "Gerak tekan ke bawah menutup ketebalan sisi bawah saat tombol diklik.",
    },
    skinCss: "",
    signatureBlocks: ["kartu-ekstrusi-3d", "ubin-isometrik"],
  },
  {
    slug: "collage-scrapbook",
    dials: { energy: 3, rhythm: 3, motion: 2 },
    iconDialect: "hand",
    motion: {
      fastMs: 140,
      baseMs: 200,
      slowMs: 280,
      ease: EASE_STANDARD,
      enter: "slide",
    },
    rationale: {
      color:
        "Warna kertas permukaan fondasi menjadi alas bagi potongan stiker dan pita warna aksen.",
      type:
        "Teks formulir dan tabel dijaga tetap tegak lurus sementara label sorotan tampil seperti guntingan.",
      icon:
        "Ikon bergaya gambar tangan melengkapi selotip dekoratif dan badge berbingkai tegas.",
      depth:
        "Bayangan kertas tipis dan kemiringan kecil pada kartu sorotan memberi efek tempelan berlapis.",
      motion:
        "Kartu miring meluruskan sudut saat hover agar mudah dibaca dan diklik.",
    },
    skinCss: "",
    signatureBlocks: ["kartu-miring-selotip", "stiker-kertas"],
  },
  {
    slug: "kinetic-typography",
    dials: { energy: 3, rhythm: 3, motion: 3 },
    iconDialect: "line-fine",
    motion: {
      fastMs: 140,
      baseMs: 220,
      slowMs: 340,
      ease: EASE_SNAPPY,
      enter: "slide",
    },
    rationale: {
      color:
        "Kontras warna teks dan sorotan aksen fondasi menonjolkan kata kunci di dalam judul raksasa.",
      type:
        "Skala huruf display ekstrem dengan spasi baris rapat menjadi pusat perhatian utama layar.",
      icon:
        "Garis halus menjaga ikon tetap minimal agar tidak bersaing dengan tipografi hero.",
      depth:
        "Kartu sederhana berborder tipis memberi panggung bersih bagi komposisi huruf besar.",
      motion:
        "Judul bergeser halus saat hover dan otomatis berhenti saat prefers-reduced-motion aktif.",
    },
    skinCss: "",
    signatureBlocks: ["judul-kinetik-hover"],
  },
  {
    slug: "scrollytelling",
    dials: { energy: 2, rhythm: 3, motion: 3 },
    iconDialect: "line-fine",
    motion: {
      fastMs: 150,
      baseMs: 240,
      slowMs: 350,
      ease: EASE_STANDARD,
      enter: "rise",
    },
    rationale: {
      color:
        "Garis rel memakai warna primer fondasi untuk menuntun mata menyusuri tahapan cerita.",
      type:
        "Nomor bab monospace berpadu paragraf baca lapang menyusun alur naratif berurutan.",
      icon:
        "Garis halus menandai titik simpul bab tanpa membebani rel vertikal.",
      depth:
        "Garis tepi kiri dan kartu bab ringan memisahkan tahapan tanpa memutus kesinambungan cerita.",
      motion:
        "Kemunculan bertahap antarbab mempertegas urutan progres dari awal hingga akhir.",
    },
    skinCss: "",
    signatureBlocks: ["rel-bab-bernomor"],
  },
  {
    slug: "gamified-ui",
    dials: { energy: 3, rhythm: 2, motion: 3 },
    iconDialect: "solid",
    motion: {
      fastMs: 130,
      baseMs: 200,
      slowMs: 300,
      ease: EASE_SPRING,
      enter: "pop",
    },
    rationale: {
      color:
        "Warna primer dan aksen fondasi menyorot bar progres XP, level, dan status misi aktif.",
      type:
        "Angka poin contoh berlabel jelas dipadukan judul misi singkat agar cepat dipindai.",
      icon:
        "Ikon solid berdaya baca tinggi cocok untuk lencana pencapaian dan kategori tugas.",
      depth:
        "Bibir bawah tebal 4px hingga 5px memberi kesan tombol dan kartu misi yang kokoh.",
      motion:
        "Pantulan ringan saat muncul dan tekan penuh ke dasar memberi kepuasan interaksi.",
    },
    skinCss: "",
    signatureBlocks: ["bar-xp-bersegmen", "lencana-misi-contoh"],
  },
  {
    slug: "generative-ai-adaptive",
    dials: { energy: 2, rhythm: 2, motion: 2 },
    iconDialect: "duotone",
    motion: {
      fastMs: 140,
      baseMs: 200,
      slowMs: 280,
      ease: EASE_STANDARD,
      enter: "fade",
    },
    rationale: {
      color:
        "Sorotan warna aksen fondasi membedakan kartu saran adaptif dari kontrol workspace biasa.",
      type:
        "Ringkasan terstruktur dan chip aksi cepat menjaga respons sistem tetap ringkas dan dapat diaudit.",
      icon:
        "Ikon duotone memberi identitas fungsi konkret pada saran tanpa memakai simbol kilau.",
      depth:
        "Ring aksen lembut di sekitar command bar memusatkan perhatian pada input konteks.",
      motion:
        "Transisi pudar dan angkatan halus menandai pembaruan saran tanpa efek berkedip berlebihan.",
    },
    skinCss: "",
    signatureBlocks: ["command-bar-adaptif", "kartu-saran-terstruktur"],
  },
] as const;

const STYLE_KIT_MAP = new Map<string, StyleKitSpec>(
  STYLE_KIT_SPECS.map((kit) => [kit.slug, kit]),
);

export function resolveStyleKit(slug: string | null | undefined): StyleKitSpec {
  if (slug) {
    const found = STYLE_KIT_MAP.get(slug.trim());
    if (found) return found;
  }
  return STYLE_KIT_SPECS[0]!;
}

