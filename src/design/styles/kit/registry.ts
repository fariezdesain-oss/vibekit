import type { DesignUiStyleSlug } from "@/design/styles/catalog";
import { MOTION_EASE_LIBRARY, resolveStyleDna } from "@/design/styles/kit/dna";
import { resolveStyleSkinCss } from "@/design/styles/kit/skins";
import type {
  MotionEaseName,
  MotionEnterKind,
  MotionFocusKind,
  MotionHoverKind,
  MotionPressKind,
  MotionProfile,
  StyleKitSpec,
} from "@/design/styles/kit/types";

export const STYLE_KIT_VERSION = "2.0.0";

function makeMotion(params: {
  fastMs: number;
  baseMs: number;
  slowMs: number;
  easeName: MotionEaseName;
  enter: MotionEnterKind;
  hover: MotionHoverKind;
  press: MotionPressKind;
  focus: MotionFocusKind;
}): MotionProfile {
  return {
    instantMs: 80,
    fastMs: params.fastMs,
    baseMs: params.baseMs,
    slowMs: params.slowMs,
    easeName: params.easeName,
    ease: MOTION_EASE_LIBRARY[params.easeName],
    enter: params.enter,
    hover: params.hover,
    press: params.press,
    focus: params.focus,
  };
}

type BaseSpecInput = Omit<StyleKitSpec, "dna" | "skinCss">;

const BASE_STYLE_KIT_SPECS: readonly BaseSpecInput[] = [
  {
    slug: "minimalism",
    dials: { energy: 1, rhythm: 1, motion: 1 },
    iconDialect: "line-fine",
    motion: makeMotion({
      fastMs: 120,
      baseMs: 160,
      slowMs: 220,
      easeName: "standard-out",
      enter: "fade",
      hover: "underline",
      press: "none",
      focus: "ring",
    }),
    rationale: {
      color:
        "Palet mengikuti warna fondasi dengan satu warna utama agar ruang kosong tetap dominan.",
      type:
        "Judul dan isi memakai pasangan huruf fondasi dengan rasio ukuran jernih tanpa ornamen.",
      icon:
        "Garis halus 1.25px menjaga ikon tetap ringan dan tidak menyaingi teks utama.",
      depth:
        "Pemisahan komponen mengandalkan border 1px tipis tanpa bayangan kartu.",
      motion:
        "Transisi pudar dan garis bawah singkat 120ms menjaga fokus tanpa mengganggu pembacaan.",
    },
    signatureBlocks: ["skala-ruang-kosong", "satu-cta-primer"],
  },
  {
    slug: "flat-design",
    dials: { energy: 1, rhythm: 2, motion: 1 },
    iconDialect: "solid",
    motion: makeMotion({
      fastMs: 120,
      baseMs: 140,
      slowMs: 180,
      easeName: "standard-out",
      enter: "none",
      hover: "invert",
      press: "invert",
      focus: "thick-ring",
    }),
    rationale: {
      color:
        "Blok warna solid dari fondasi memisahkan bagian halaman tanpa gradien maupun kilau.",
      type:
        "Hierarki mengandalkan ukuran dan bobot huruf fondasi di atas bidang datar.",
      icon:
        "Bentuk terisi penuh dalam wadah persegi selaras dengan permukaan 2D rata.",
      depth:
        "Semua kartu dan tombol memakai elevasi nol tanpa drop shadow sama sekali.",
      motion:
        "Perubahan status berlangsung langsung lewat inversi warna tanpa animasi masuk.",
    },
    signatureBlocks: ["ubin-blok-solid", "strip-kategori-datar"],
  },
  {
    slug: "flat-2-0",
    dials: { energy: 1, rhythm: 2, motion: 2 },
    iconDialect: "solid",
    motion: makeMotion({
      fastMs: 140,
      baseMs: 180,
      slowMs: 240,
      easeName: "emphasized",
      enter: "fade",
      hover: "lift-sm",
      press: "scale-98",
      focus: "ring",
    }),
    rationale: {
      color:
        "Warna fondasi dipadukan perbedaan permukaan tipis untuk menandai area interaktif.",
      type:
        "Keterbacaan dibangun dari kontras bobot judul dan teks isi fondasi yang rapi.",
      icon:
        "Ikon solid bersudut bulat dalam squircle memberi penanda visual cepat pada navigasi.",
      depth:
        "Elevasi mikro tiga tingkat membedakan kartu aktif dari latar dasar.",
      motion:
        "Angkatan 1px saat hover memberi umpan balik klik halus tanpa memperlambat alur kerja.",
    },
    signatureBlocks: ["tingkat-elevasi-mikro", "kartu-terangkat-flat2"],
  },
  {
    slug: "swiss-typographic",
    dials: { energy: 2, rhythm: 3, motion: 1 },
    iconDialect: "line-fine",
    motion: makeMotion({
      fastMs: 120,
      baseMs: 150,
      slowMs: 200,
      easeName: "snap",
      enter: "none",
      hover: "underline",
      press: "invert",
      focus: "underline",
    }),
    rationale: {
      color:
        "Kontras tegas antara warna teks fondasi dan aksen terfokus menegaskan struktur grid.",
      type:
        "Skala judul besar rata kiri dan indeks angka menjadi tulang punggung komposisi halaman.",
      icon:
        "Garis tipis 1.5px berujung persegi selaras dengan garis aturan 2px pada grid 12 kolom.",
      depth:
        "Bidang datar berbatas garis tegas menggantikan bayangan agar presisi cetak terjaga.",
      motion:
        "Garis bawah tebal bergeser 150ms tanpa animasi masuk menjaga disiplin tata letak poster Swiss.",
    },
    signatureBlocks: ["grid-12-kolom", "indeks-angka-besar"],
  },
  {
    slug: "skeuomorphism",
    dials: { energy: 2, rhythm: 2, motion: 2 },
    iconDialect: "emboss",
    motion: makeMotion({
      fastMs: 120,
      baseMs: 200,
      slowMs: 280,
      easeName: "standard-out",
      enter: "rise",
      hover: "lift-sm",
      press: "inset",
      focus: "double-ring",
    }),
    rationale: {
      color:
        "Warna permukaan fondasi dipadukan sorotan tepi atas dan bayangan bawah agar terasa fisik.",
      type:
        "Huruf fondasi diberi kontras kuat agar tetap jelas di atas panel berbingkai ganda.",
      icon:
        "Gaya emboss dalam wadah lingkaran meniru tombol instrumen nyata yang selaras dengan bezel panel.",
      depth:
        "Kombinasi highlight inset atas dan bayangan luar menciptakan kesan tebal dan taktil.",
      motion:
        "Tombol tertekan inset 120ms menyerupai mekanisme sakelar fisik yang presisi.",
    },
    signatureBlocks: ["knob-dial-kontrol", "sakelar-fisik"],
  },
  {
    slug: "neumorphism",
    dials: { energy: 1, rhythm: 1, motion: 2 },
    iconDialect: "emboss",
    motion: makeMotion({
      fastMs: 150,
      baseMs: 200,
      slowMs: 280,
      easeName: "emphasized",
      enter: "fade",
      hover: "sink",
      press: "inset",
      focus: "ring",
    }),
    rationale: {
      color:
        "Permukaan memakai warna dasar fondasi yang seragam dengan latar untuk efek timbul lembut.",
      type:
        "Teks utama menjaga rasio kontras tinggi agar mudah dibaca di atas permukaan lunak.",
      icon:
        "Ikon emboss tonal dalam squircle menyatu dengan tombol yang tampak dicetak dari bahan sama.",
      depth:
        "Dua bayangan berlawanan arah membentuk tonjolan keluar dan cekungan masuk pada input.",
      motion:
        "Transisi 200ms mengubah elemen timbul menjadi cekung saat ditekan tanpa translate.",
    },
    signatureBlocks: ["input-tenggelam", "toggle-tertekan"],
  },
  {
    slug: "glassmorphism",
    dials: { energy: 2, rhythm: 2, motion: 2 },
    iconDialect: "duotone",
    motion: makeMotion({
      fastMs: 150,
      baseMs: 180,
      slowMs: 280,
      easeName: "emphasized",
      enter: "rise",
      hover: "border-glow",
      press: "scale-98",
      focus: "ring",
    }),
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
        "Sorotan tepi cahaya 180ms memberi umpan balik lembut saat panel kaca disentuh.",
    },
    signatureBlocks: ["kartu-kaca-berlapis", "panel-metrik-kaca"],
  },
  {
    slug: "claymorphism",
    dials: { energy: 2, rhythm: 2, motion: 3 },
    iconDialect: "emboss",
    motion: makeMotion({
      fastMs: 160,
      baseMs: 220,
      slowMs: 320,
      easeName: "soft-spring",
      enter: "scale-in",
      hover: "lift-md",
      press: "scale-97",
      focus: "ring",
    }),
    rationale: {
      color:
        "Warna fondasi tampil lebih empuk lewat sorotan dalam terang dan bayangan luar lembut.",
      type:
        "Huruf fondasi berpadu ruang longgar di dalam kartu beradius 24px agar terasa ramah.",
      icon:
        "Ikon emboss dalam pil serasi dengan chip dan avatar inisial yang tampak menggembung.",
      depth:
        "Sudut membulat besar dan dua bayangan dalam membangun kesan gumpalan tiga dimensi ringan.",
      motion:
        "Angkatan 2px dan tekan squash 0.97 dengan overshoot maks 1.14 menjaga gerak tetap halus.",
    },
    signatureBlocks: ["chip-menggembung", "avatar-inisial-clay"],
  },
  {
    slug: "liquid-glass",
    dials: { energy: 3, rhythm: 2, motion: 3 },
    iconDialect: "duotone",
    motion: makeMotion({
      fastMs: 160,
      baseMs: 240,
      slowMs: 340,
      easeName: "soft-spring",
      enter: "rise",
      hover: "scale-sm",
      press: "scale-98",
      focus: "double-ring",
    }),
    rationale: {
      color:
        "Tint warna primer dan aksen fondasi membentuk sorotan cair di balik kapsul kaca.",
      type:
        "Tipografi bersih menjaga isi tetap jernih di dalam kapsul navigasi berkilau.",
      icon:
        "Ikon duotone tipis dengan halo memberi aksen dua nada seimbang dengan pantulan specular.",
      depth:
        "Efek blur dibatasi maksimal pada dua permukaan agar tepi kapsul tetap ringan dirender.",
      motion:
        "Indikator nav geser dan skala tipis 240ms menciptakan perpindahan antarstatus yang cair.",
    },
    signatureBlocks: ["nav-kapsul-specular", "transisi-morf"],
  },
  {
    slug: "brutalism",
    dials: { energy: 3, rhythm: 3, motion: 1 },
    iconDialect: "line-bold",
    motion: makeMotion({
      fastMs: 120,
      baseMs: 140,
      slowMs: 180,
      easeName: "linear",
      enter: "none",
      hover: "invert",
      press: "sink-2",
      focus: "thick-ring",
    }),
    rationale: {
      color:
        "Warna dasar dan warna teks fondasi dipertemukan langsung tanpa gradasi pelembut.",
      type:
        "Judul berbobot 800 dan label tampil blak-blakan dengan garis pembatas tebal 3px.",
      icon:
        "Garis tebal 2.5px berujung persegi mengimbangi border kotak 3px.",
      depth:
        "Sudut siku 0px dan blok berimpitan meniadakan bayangan kabur demi kesan mentah.",
      motion:
        "Inversi penuh 120ms linear dan geser tekan 2px menegaskan sikap langsung gaya brutalist.",
    },
    signatureBlocks: ["blok-tabrakan", "garis-tebal-mentah"],
  },
  {
    slug: "neubrutalism",
    dials: { energy: 3, rhythm: 2, motion: 2 },
    iconDialect: "line-bold",
    motion: makeMotion({
      fastMs: 120,
      baseMs: 160,
      slowMs: 220,
      easeName: "snap",
      enter: "slide",
      hover: "offset-pull",
      press: "close-offset",
      focus: "thick-ring",
    }),
    rationale: {
      color:
        "Warna cerah fondasi dibingkai garis warna teks utama agar kontras tetap tinggi.",
      type:
        "Bobot huruf tegas memisahkan judul stiker, angka ringkasan, dan teks aksi.",
      icon:
        "Ikon garis tebal dengan lapis offset keras berpadu rapi dengan border 2px.",
      depth:
        "Bayangan keras 4px tanpa blur memberi elevasi grafis yang terukur pada setiap blok.",
      motion:
        "Hover menarik (-2px,-2px) dan tekan menutup offset bayangan untuk umpan balik mekanis.",
    },
    signatureBlocks: ["stiker-badge", "bayangan-keras-offset"],
  },
  {
    slug: "maximalism",
    dials: { energy: 3, rhythm: 3, motion: 3 },
    iconDialect: "duotone",
    motion: makeMotion({
      fastMs: 150,
      baseMs: 220,
      slowMs: 320,
      easeName: "soft-spring",
      enter: "scale-in",
      hover: "scale-sm",
      press: "close-offset",
      focus: "double-ring",
    }),
    rationale: {
      color:
        "Warna primer dan aksen fondasi dipakai serempak dalam kepadatan terkurasi maksimal tiga warna.",
      type:
        "Kontras skala antara angka raksasa dan label padat memandu mata melintasi banyak informasi.",
      icon:
        "Ikon duotone berbingkai stiker memberi detail dua lapis yang seimbang dengan komposisi padat.",
      depth:
        "Kartu berlapis berborder ganda memisahkan kelompok data di dalam layar yang kaya elemen.",
      motion:
        "Masuk berurutan dengan skala 1.02 saat hover menonjolkan blok prioritas secara terkendali.",
    },
    signatureBlocks: ["blok-bertumpuk", "angka-raksasa"],
  },
  {
    slug: "retro-y2k",
    dials: { energy: 3, rhythm: 2, motion: 2 },
    iconDialect: "emboss",
    motion: makeMotion({
      fastMs: 140,
      baseMs: 200,
      slowMs: 260,
      easeName: "emphasized",
      enter: "slide",
      hover: "border-glow",
      press: "inset",
      focus: "double-ring",
    }),
    rationale: {
      color:
        "Warna fondasi diberi bingkai krom satu bidang gradien agar bernuansa portal awal tahun 2000.",
      type:
        "Label monospace dan judul padat memisahkan bar status sistem dari isi halaman.",
      icon:
        "Ikon emboss heksagonal menyerupai tombol perangkat lunak klasik dengan sorotan atas tipis.",
      depth:
        "Bevel ganda dan highlight inset atas memberi dimensi kapsul khas antarmuka Y2K.",
      motion:
        "Kilau tepi dan pembalikan inset meniru klik panel kontrol desktop klasik secara halus.",
    },
    signatureBlocks: ["bingkai-krom", "bar-status-portal"],
  },
  {
    slug: "cyberpunk-scifi",
    dials: { energy: 3, rhythm: 2, motion: 2 },
    iconDialect: "hud",
    motion: makeMotion({
      fastMs: 120,
      baseMs: 180,
      slowMs: 260,
      easeName: "snap",
      enter: "wipe",
      hover: "border-glow",
      press: "sink-2",
      focus: "bracket",
    }),
    rationale: {
      color:
        "Mode gelap paksa memadukan permukaan pekat dan garis aksen primer fondasi yang tajam.",
      type:
        "Angka monospace menampilkan metrik teknis secara presisi di dalam panel sudut terpotong.",
      icon:
        "Ikon HUD berpotongan sudut teknis mengikuti bingkai panel instrumen digital.",
      depth:
        "Pendar garis tepi dibatasi hanya pada elemen fokus dan tombol utama agar teks tetap terbaca.",
      motion:
        "Sapuan masuk wipe sekali 180ms dan tepi menyala 120ms menandai pembaruan tanpa loop.",
    },
    signatureBlocks: ["panel-hud-bersudut", "sapuan-masuk-sekali"],
  },
  {
    slug: "vaporwave-synthwave",
    dials: { energy: 3, rhythm: 2, motion: 3 },
    iconDialect: "hud",
    motion: makeMotion({
      fastMs: 150,
      baseMs: 220,
      slowMs: 340,
      easeName: "emphasized",
      enter: "rise",
      hover: "lift-md",
      press: "scale-98",
      focus: "double-ring",
    }),
    rationale: {
      color:
        "Gradien pita senja dibentuk dari warna primer dan aksen fondasi sebagai identitas atmosfer retro.",
      type:
        "Judul display kontras besar berpasangan dengan label monospace agar navigasi tetap terstruktur.",
      icon:
        "Ikon HUD dua tone tipis menjaga keterbacaan di atas latar gelap bergaris grid statis.",
      depth:
        "Pendar aksen terkendali memisahkan kartu kontrol dari latar bergrid tanpa menyilaukan mata.",
      motion:
        "Kenaikan halus 220ms bernada sinematik melengkapi transisi kartu dan tombol aksi.",
    },
    signatureBlocks: ["pita-senja-synth", "grid-perspektif"],
  },
  {
    slug: "pixel-art-8bit",
    dials: { energy: 2, rhythm: 2, motion: 2 },
    iconDialect: "pixel",
    motion: makeMotion({
      fastMs: 120,
      baseMs: 180,
      slowMs: 240,
      easeName: "steps-4",
      enter: "step",
      hover: "offset-pull",
      press: "close-offset",
      focus: "thick-ring",
    }),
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
        "Fungsi timing steps(4) mematahkan gerak menjadi langkah diskret menyerupai frame gim klasik.",
    },
    signatureBlocks: ["bar-hp-xp-berpetak", "transisi-steps"],
  },
  {
    slug: "bauhaus",
    dials: { energy: 2, rhythm: 3, motion: 2 },
    iconDialect: "line-bold",
    motion: makeMotion({
      fastMs: 130,
      baseMs: 160,
      slowMs: 240,
      easeName: "snap",
      enter: "slide",
      hover: "invert",
      press: "sink-2",
      focus: "thick-ring",
    }),
    rationale: {
      color:
        "Warna primer dan aksen fondasi mengisi bentuk dasar secara murni tanpa gradasi.",
      type:
        "Tipografi geometris berpadu garis pemisah solid membangun ritme konstruktif.",
      icon:
        "Garis tebal lugas dalam lingkaran mengulang disiplin bentuk geometris dasar.",
      depth:
        "Bidang datar berborder 2px dipasangkan bayangan offset tajam hanya saat tombol disorot.",
      motion:
        "Pertukaran blok warna 160ms memindahkan perhatian antarblok geometris secara tertib.",
    },
    signatureBlocks: ["komposisi-bentuk-dasar", "pita-primer-bauhaus"],
  },
  {
    slug: "bento-grid",
    dials: { energy: 2, rhythm: 3, motion: 2 },
    iconDialect: "solid",
    motion: makeMotion({
      fastMs: 140,
      baseMs: 180,
      slowMs: 260,
      easeName: "emphasized",
      enter: "rise",
      hover: "lift-sm",
      press: "scale-98",
      focus: "ring",
    }),
    rationale: {
      color:
        "Perbedaan halus antara surface dan surface-alt fondasi memisahkan ubin tanpa warna berisik.",
      type:
        "Setiap ubin membatasi teks pada satu judul singkat dan satu nilai metrik utama.",
      icon:
        "Ikon solid kecil dalam squircle menjadi jangkar visual di pojok tiap ubin informasi.",
      depth:
        "Radius 20px yang seragam dan bayangan ringan menyatukan ubin berukuran berbeda.",
      motion:
        "Ubin naik 1px dan tepi aksen 180ms membantu mata memindai susunan grid.",
    },
    signatureBlocks: ["ubin-bento-modular", "ubin-sparkline-bento"],
  },
  {
    slug: "material-design",
    dials: { energy: 2, rhythm: 2, motion: 2 },
    iconDialect: "solid",
    motion: makeMotion({
      fastMs: 140,
      baseMs: 200,
      slowMs: 280,
      easeName: "standard-out",
      enter: "rise",
      hover: "lift-sm",
      press: "scale-98",
      focus: "ring",
    }),
    rationale: {
      color:
        "Perbedaan permukaan tonal dari palet fondasi memisahkan lapisan navigasi dan konten.",
      type:
        "Label kapsul, chip, dan judul memakai huruf fondasi dengan hierarki bobot yang konsisten.",
      icon:
        "Ikon solid membulat seimbang dengan bentuk tombol pil penuh khas sistem komponen modern.",
      depth:
        "Tingkatan elevasi shadow 0 sampai 3 membedakan kartu diam, tombol, dan panel mengambang.",
      motion:
        "Riak radial CSS 280ms dan kenaikan elevasi memberi kejelasan status di setiap kontrol.",
    },
    signatureBlocks: ["elevasi-tonal", "riak-tekan-css"],
  },
  {
    slug: "fluent-design",
    dials: { energy: 2, rhythm: 2, motion: 2 },
    iconDialect: "duotone",
    motion: makeMotion({
      fastMs: 130,
      baseMs: 180,
      slowMs: 250,
      easeName: "snap",
      enter: "fade",
      hover: "ring",
      press: "scale-98",
      focus: "double-ring",
    }),
    rationale: {
      color:
        "Permukaan netral fondasi diberi penanda garis aksen kecil pada tab dan menu aktif.",
      type:
        "Kepadatan teks produktivitas diatur dengan ukuran rapi dan jarak konsisten.",
      icon:
        "Ikon duotone halus memperjelas kelompok perintah di bilah alat tanpa terlihat berat.",
      depth:
        "Lapisan permukaan mika dengan border 1px dan bayangan rendah menjaga fokus kerja.",
      motion:
        "Reveal tepi 130ms dan fokus ring ganda memberi umpan balik cepat di daftar padat.",
    },
    signatureBlocks: ["sorot-reveal-hover", "daftar-produktif-fluent"],
  },
  {
    slug: "spatial-ui",
    dials: { energy: 2, rhythm: 2, motion: 3 },
    iconDialect: "duotone",
    motion: makeMotion({
      fastMs: 160,
      baseMs: 240,
      slowMs: 340,
      easeName: "soft-spring",
      enter: "rise",
      hover: "lift-md",
      press: "scale-98",
      focus: "double-ring",
    }),
    rationale: {
      color:
        "Permukaan kaca semi-transparan mengambil warna fondasi agar jendela mengambang tetap menyatu.",
      type:
        "Huruf fondasi berjarak lega menjaga keterbacaan di atas bilah kontrol mengambang.",
      icon:
        "Ikon duotone besar dalam lingkaran halo memberi kedalaman dua lapis di tombol kapsul.",
      depth:
        "Jendela radius 28px membatasi efek blur maksimal pada dua panel utama.",
      motion:
        "Angkatan Z dan skala 1.01 selama 240ms mensimulasikan jarak kedalaman spasial.",
    },
    signatureBlocks: ["lapisan-kedalaman-z", "bilah-kapsul-melayang"],
  },
  {
    slug: "editorial-magazine",
    dials: { energy: 2, rhythm: 3, motion: 1 },
    iconDialect: "line-fine",
    motion: makeMotion({
      fastMs: 150,
      baseMs: 200,
      slowMs: 280,
      easeName: "standard-out",
      enter: "fade",
      hover: "underline",
      press: "none",
      focus: "underline",
    }),
    rationale: {
      color:
        "Warna teks dan latar fondasi menciptakan kontras cetak bersih dengan aksen hemat.",
      type:
        "Judul display besar, huruf awal menonjol, dan kolom baca maksimal 68ch menuntun ritme artikel.",
      icon:
        "Garis halus 1.2px dengan aksen putus menjaga ikon tetap sopan di samping teks panjang.",
      depth:
        "Garis aturan horizontal 1px memisahkan bagian cerita tanpa kartu bayangan tebal.",
      motion:
        "Garis bawah tautan 150ms dan pudar tenang 200ms menjaga ketenangan halaman publikasi.",
    },
    signatureBlocks: ["huruf-awal-besar", "kutipan-editorial"],
  },
  {
    slug: "dark-mode",
    dials: { energy: 1, rhythm: 1, motion: 1 },
    iconDialect: "line-fine",
    motion: makeMotion({
      fastMs: 140,
      baseMs: 180,
      slowMs: 240,
      easeName: "standard-out",
      enter: "fade",
      hover: "tint",
      press: "none",
      focus: "ring",
    }),
    rationale: {
      color:
        "Mode gelap paksa memetakan palet fondasi ke permukaan bertingkat gelap yang nyaman di mata.",
      type:
        "Kontras teks terjaga pada rasio aman tanpa putih silau di atas permukaan gelap.",
      icon:
        "Garis halus opasitas 0.8 meminimalkan silau visual sehingga ikon tetap tajam di latar gelap.",
      depth:
        "Tingkat kecerahan permukaan dan border tonal membedakan kartu tanpa bayangan pekat.",
      motion:
        "Hover menaikkan luminansi 4% selama 140ms tanpa transform untuk kenyamanan mata.",
    },
    signatureBlocks: ["permukaan-bertingkat-gelap", "skala-luminansi-gelap"],
  },
  {
    slug: "monochromatic",
    dials: { energy: 1, rhythm: 2, motion: 1 },
    iconDialect: "line-fine",
    motion: makeMotion({
      fastMs: 140,
      baseMs: 170,
      slowMs: 220,
      easeName: "emphasized",
      enter: "fade",
      hover: "tint",
      press: "none",
      focus: "ring",
    }),
    rationale: {
      color:
        "Aksen disatukan ke rona warna primer fondasi dalam lima langkah tint yang konsisten.",
      type:
        "Perbedaan ukuran dan ketebalan huruf mengambil alih peran pemisah hierarki visual.",
      icon:
        "Garis halus satu nada dalam squircle menjaga keseragaman tanpa warna tambahan.",
      depth:
        "Gradasi tonal permukaan dan garis batas tipis memisahkan panel secara tenang.",
      motion:
        "Pergeseran satu langkah tint 140ms memberi umpan balik tanpa memecah kesatuan rona.",
    },
    signatureBlocks: ["satu-rona-bertingkat", "tangga-tint-mono"],
  },
  {
    slug: "high-contrast",
    dials: { energy: 1, rhythm: 1, motion: 1 },
    iconDialect: "line-bold",
    motion: makeMotion({
      fastMs: 120,
      baseMs: 120,
      slowMs: 160,
      easeName: "linear",
      enter: "none",
      hover: "none",
      press: "invert",
      focus: "thick-ring",
    }),
    rationale: {
      color:
        "Latar dan teks dipaksa ke titik kontras maksimum sambil mempertahankan warna primer fondasi.",
      type:
        "Bobot huruf jelas dan ukuran stabil memprioritaskan keterbacaan bagi semua pengguna.",
      icon:
        "Garis tebal 2.4px berbingkai ganda memastikan setiap simbol terbaca cepat pada ukuran kecil.",
      depth:
        "Border 2px penuh di setiap kartu, input, dan tombol menggantikan bayangan kabur.",
      motion:
        "Cincin fokus 3px ganda tampil instan tanpa animasi agar navigasi papan ketik selalu pasti.",
    },
    signatureBlocks: ["cincin-fokus-3px", "batas-kontras-maksimum"],
  },
  {
    slug: "aurora-mesh-gradient",
    dials: { energy: 3, rhythm: 2, motion: 2 },
    iconDialect: "duotone",
    motion: makeMotion({
      fastMs: 150,
      baseMs: 200,
      slowMs: 300,
      easeName: "emphasized",
      enter: "rise",
      hover: "lift-md",
      press: "scale-98",
      focus: "ring",
    }),
    rationale: {
      color:
        "Latar mesh radial statis memakai warna primer dan aksen fondasi sebagai panggung kartu solid.",
      type:
        "Teks utama diletakkan di dalam kartu berlatar solid agar rasio kontras tetap aman.",
      icon:
        "Ikon duotone dalam squircle menyambungkan warna aksen latar ke dalam kontrol kartu.",
      depth:
        "Pemisahan jelas antara panggung mesh statis dan permukaan kartu solid tanpa blur.",
      motion:
        "Kartu naik 2px dan tepi aksen 200ms hanya aktif saat hover tanpa animasi latar terus-menerus.",
    },
    signatureBlocks: ["latar-mesh-statis", "kartu-baca-aurora"],
  },
  {
    slug: "organic-hand-drawn",
    dials: { energy: 2, rhythm: 3, motion: 2 },
    iconDialect: "hand",
    motion: makeMotion({
      fastMs: 140,
      baseMs: 220,
      slowMs: 300,
      easeName: "soft-spring",
      enter: "rise",
      hover: "wobble",
      press: "sink-2",
      focus: "ring",
    }),
    rationale: {
      color:
        "Warna hangat atau cerah fondasi dipadukan garis tepi warna teks menyerupai tinta pena.",
      type:
        "Judul fondasi disandingkan garis bawah SVG bergelombang untuk aksen personal.",
      icon:
        "Ikon sketsa tangan dengan jitter deterministik selaras dengan tepi asimetris.",
      depth:
        "Sudut radius asimetris dan bayangan offset tipis meniru potongan kertas catatan tempel.",
      motion:
        "Ayunan 1 derajat 220ms saat hover memberi kesan kartu kertas yang ringan disentuh.",
    },
    signatureBlocks: ["garis-bawah-svg", "tepi-sketsa-asimetris"],
  },
  {
    slug: "corporate-memphis",
    dials: { energy: 2, rhythm: 3, motion: 2 },
    iconDialect: "solid",
    motion: makeMotion({
      fastMs: 140,
      baseMs: 200,
      slowMs: 280,
      easeName: "soft-spring",
      enter: "scale-in",
      hover: "scale-sm",
      press: "scale-97",
      focus: "ring",
    }),
    rationale: {
      color:
        "Blok warna datar primer dan aksen fondasi mengisi bentuk geometris ceria tanpa bayangan gelap.",
      type:
        "Judul tegas berpasangan tombol pil besar menciptakan nada komunikasi produk yang ramah.",
      icon:
        "Ikon solid di dalam blob organik menyatu dengan ilustrasi vektor datar.",
      depth:
        "Radius 22px dan perbedaan warna bidang memisahkan kartu secara ringan.",
      motion:
        "Pengembangan 1.02 selama 200ms saat tombol disorot membuat interaksi terasa ramah dan terkendali.",
    },
    signatureBlocks: ["bentuk-geometris-abstrak", "banner-ilustrasi-memphis"],
  },
  {
    slug: "isometric-3d",
    dials: { energy: 2, rhythm: 2, motion: 2 },
    iconDialect: "iso",
    motion: makeMotion({
      fastMs: 120,
      baseMs: 180,
      slowMs: 250,
      easeName: "snap",
      enter: "rise",
      hover: "lift-sm",
      press: "sink-3",
      focus: "ring",
    }),
    rationale: {
      color:
        "Warna fondasi dipetakan ke sisi atas terang dan sisi bawah gelap untuk kesan volume tiga dimensi.",
      type:
        "Tipografi bersih menjaga label metrik tetap datar dan mudah dibaca di atas kartu bervolume.",
      icon:
        "Ikon proyeksi isometrik dua lapis menegaskan perspektif yang konsisten dengan ubin.",
      depth:
        "Ekstrusi sisi bawah 5px memunculkan ketinggian fisik pada kartu dan tombol.",
      motion:
        "Gerak tekan tenggelam 3px selama 120ms menutup ketebalan sisi bawah saat tombol diklik.",
    },
    signatureBlocks: ["kartu-ekstrusi-3d", "ubin-isometrik"],
  },
  {
    slug: "collage-scrapbook",
    dials: { energy: 3, rhythm: 3, motion: 2 },
    iconDialect: "hand",
    motion: makeMotion({
      fastMs: 140,
      baseMs: 200,
      slowMs: 280,
      easeName: "emphasized",
      enter: "slide",
      hover: "tilt-straight",
      press: "sink-2",
      focus: "ring",
    }),
    rationale: {
      color:
        "Warna kertas permukaan fondasi menjadi alas bagi potongan stiker dan pita warna aksen.",
      type:
        "Teks formulir dan tabel dijaga tetap tegak lurus sementara label sorotan tampil seperti guntingan.",
      icon:
        "Ikon tangan tebal di wadah miring melengkapi selotip dekoratif dan badge potongan kertas.",
      depth:
        "Bayangan kertas tipis dan kemiringan maksimal 1.5 derajat hanya pada kartu sorotan.",
      motion:
        "Kartu miring meluruskan sudut 200ms saat hover agar mudah dibaca dan diklik.",
    },
    signatureBlocks: ["kartu-miring-selotip", "stiker-kertas"],
  },
  {
    slug: "kinetic-typography",
    dials: { energy: 3, rhythm: 3, motion: 3 },
    iconDialect: "line-fine",
    motion: makeMotion({
      fastMs: 140,
      baseMs: 240,
      slowMs: 340,
      easeName: "snap",
      enter: "slide",
      hover: "underline",
      press: "scale-98",
      focus: "underline",
    }),
    rationale: {
      color:
        "Kontras warna teks dan sorotan aksen fondasi menonjolkan kata kunci di dalam judul raksasa.",
      type:
        "Skala huruf display ekstrem dengan spasi baris rapat menjadi pusat perhatian utama layar.",
      icon:
        "Garis halus 1.35px menjaga ikon tetap minimal agar tidak bersaing dengan tipografi hero.",
      depth:
        "Kartu sederhana berborder tipis memberi panggung bersih bagi komposisi huruf besar.",
      motion:
        "Judul bergeser translateX 6px selama 240ms tanpa animasi letter-spacing agar bebas reflow.",
    },
    signatureBlocks: ["judul-kinetik-hover", "sorot-kata-kinetik"],
  },
  {
    slug: "scrollytelling",
    dials: { energy: 2, rhythm: 3, motion: 3 },
    iconDialect: "line-fine",
    motion: makeMotion({
      fastMs: 150,
      baseMs: 240,
      slowMs: 350,
      easeName: "emphasized",
      enter: "rise",
      hover: "tint",
      press: "none",
      focus: "ring",
    }),
    rationale: {
      color:
        "Garis rel memakai warna primer fondasi untuk menuntun mata menyusuri tahapan cerita.",
      type:
        "Nomor bab monospace berpadu paragraf baca lapang menyusun alur naratif berurutan.",
      icon:
        "Ikon garis simpul dalam lingkaran menandai titik bab tanpa membebani rel vertikal.",
      depth:
        "Garis tepi kiri dan kartu bab ringan memisahkan tahapan tanpa memutus kesinambungan cerita.",
      motion:
        "Kemunculan bertahap 240ms antarbab mempertegas urutan progres dari awal hingga akhir.",
    },
    signatureBlocks: ["rel-bab-bernomor", "progres-bab-vertikal"],
  },
  {
    slug: "gamified-ui",
    dials: { energy: 3, rhythm: 2, motion: 3 },
    iconDialect: "solid",
    motion: makeMotion({
      fastMs: 140,
      baseMs: 200,
      slowMs: 300,
      easeName: "soft-spring",
      enter: "scale-in",
      hover: "lift-sm",
      press: "sink-3",
      focus: "ring",
    }),
    rationale: {
      color:
        "Warna primer dan aksen fondasi menyorot bar progres XP, level, dan status misi aktif.",
      type:
        "Angka poin contoh berlabel jelas dipadukan judul misi singkat agar cepat dipindai.",
      icon:
        "Ikon solid dalam lencana heksagonal cocok untuk kategori misi dan pencapaian.",
      depth:
        "Bibir bawah tebal 5px memberi kesan tombol dan kartu misi yang kokoh.",
      motion:
        "Tekan tenggelam 3px selama 140ms dengan overshoot lembut menjaga interaksi tetap responsif.",
    },
    signatureBlocks: ["bar-xp-bersegmen", "lencana-misi-contoh"],
  },
  {
    slug: "generative-ai-adaptive",
    dials: { energy: 2, rhythm: 2, motion: 2 },
    iconDialect: "duotone",
    motion: makeMotion({
      fastMs: 160,
      baseMs: 200,
      slowMs: 280,
      easeName: "standard-out",
      enter: "fade",
      hover: "ring",
      press: "scale-98",
      focus: "double-ring",
    }),
    rationale: {
      color:
        "Sorotan warna aksen fondasi membedakan kartu saran adaptif dari kontrol workspace biasa.",
      type:
        "Ringkasan terstruktur dan chip aksi cepat menjaga respons sistem tetap ringkas dan dapat diaudit.",
      icon:
        "Ikon duotone fungsional memberi identitas konkret pada saran tanpa memakai simbol kilau.",
      depth:
        "Ring aksen lembut di sekitar command bar memusatkan perhatian pada input konteks.",
      motion:
        "Ring aksen 160ms dan pudar 200ms menandai pembaruan saran tanpa efek berkedip.",
    },
    signatureBlocks: ["command-bar-adaptif", "kartu-saran-terstruktur"],
  },
  {
    slug: "material-you",
    dials: { energy: 2, rhythm: 2, motion: 2 },
    iconDialect: "solid",
    motion: makeMotion({
      fastMs: 150,
      baseMs: 200,
      slowMs: 290,
      easeName: "emphasized",
      enter: "rise",
      hover: "tint",
      press: "scale-98",
      focus: "ring",
    }),
    rationale: {
      color:
        "Kontainer tonal diturunkan langsung dari warna primer fondasi melalui color-mix tanpa mengunci palet eksternal.",
      type:
        "Judul dan label kapsul memakai huruf fondasi dengan jarak lapang agar mudah dipindai.",
      icon:
        "Ikon solid dalam wadah pil serasi dengan bentuk tombol kapsul dan FAB squircle.",
      depth:
        "Perbedaan tingkat kepekatan kontainer tonal menggantikan ketergantungan pada bayangan berat.",
      motion:
        "Overlay state layer 200ms memberi respons tonal lembut tanpa riak berat.",
    },
    signatureBlocks: ["palet-tonal-fondasi", "fab-ekspresif"],
  },
  {
    slug: "terminal",
    dials: { energy: 2, rhythm: 2, motion: 1 },
    iconDialect: "hud",
    motion: makeMotion({
      fastMs: 120,
      baseMs: 120,
      slowMs: 160,
      easeName: "linear",
      enter: "none",
      hover: "invert",
      press: "none",
      focus: "bracket",
    }),
    rationale: {
      color:
        "Mode gelap paksa menjaga keterbacaan log dan baris perintah dengan sorotan primer terukur.",
      type:
        "Huruf monospace dipakai menyeluruh sebagai identitas antarmuka baris perintah agar kolom log sejajar.",
      icon:
        "Ikon HUD monospace bersudut siku selaras dengan garis bingkai 1px panel perintah.",
      depth:
        "Batas garis 1px tajam tanpa blur memisahkan panel perintah dari tabel log tanpa bayangan.",
      motion:
        "Inversi baris cepat tanpa animasi masuk menjaga responsivitas antarmuka perintah.",
    },
    signatureBlocks: ["panel-prompt-monospace", "tabel-log-terstruktur"],
  },
  {
    slug: "manga",
    dials: { energy: 3, rhythm: 3, motion: 2 },
    iconDialect: "hand",
    motion: makeMotion({
      fastMs: 120,
      baseMs: 160,
      slowMs: 240,
      easeName: "snap",
      enter: "wipe",
      hover: "offset-pull",
      press: "close-offset",
      focus: "thick-ring",
    }),
    rationale: {
      color:
        "Kontras tinta warna teks di atas permukaan fondasi dipadukan aksen primer pada tombol aksi utama.",
      type:
        "Judul tegas berpasangan gelembung keterangan singkat tanpa meniru karakter komik mana pun.",
      icon:
        "Ikon tinta tebal berbingkai menyatu alami dengan garis bingkai panel 3px.",
      depth:
        "Bayangan offset keras dan pola halftone terbatas pada satu panel membentuk kedalaman halaman komik.",
      motion:
        "Dorongan cepat (-2px,-2px) 160ms menutup offset bayangan menyerupai penegasan bingkai panel.",
    },
    signatureBlocks: ["panel-tinta-tebal", "bubble-halftone-terbatas"],
  },
];

export const STYLE_KIT_SPECS: readonly StyleKitSpec[] = BASE_STYLE_KIT_SPECS.map(
  (spec) => ({
    ...spec,
    dna: resolveStyleDna(spec.slug),
    skinCss: resolveStyleSkinCss(spec.slug),
  }),
);

const STYLE_KIT_MAP = new Map<string, StyleKitSpec>(
  STYLE_KIT_SPECS.map((kit) => [kit.slug, kit]),
);

export function resolveStyleKit(
  slug: DesignUiStyleSlug | string | null | undefined,
): StyleKitSpec {
  if (slug) {
    const found = STYLE_KIT_MAP.get(slug.trim());
    if (found) return found;
  }
  return STYLE_KIT_SPECS[0]!;
}
