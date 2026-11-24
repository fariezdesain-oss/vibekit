import { resolveDesignUiStylePattern } from "@/design/styles/catalog";
import { EFFECT_BUDGET_BY_LEVEL, type EffectBudget } from "@/design/styles/kit/dna";
import { buildMotionStackMarkdownSection } from "@/design/styles/kit/motion-stack";
import { resolveStyleKit, STYLE_KIT_VERSION } from "@/design/styles/kit/registry";
import type { StyleKitSpec } from "@/design/styles/kit/types";
import type { DesignEffectLevel } from "@/lib/schemas/design";

export interface StyleKitClassEntry {
  component: string;
  classes: string;
  usage: string;
}

export function buildKitClassTable(
  prefix: StyleKitSpec["prefix"],
): readonly StyleKitClassEntry[] {
  const p = prefix;
  return [
    {
      component: "Tombol",
      classes: `.${p}-btn, .${p}-btn--primary, .${p}-btn--sm, .${p}-btn--lg, .${p}-btn--ghost`,
      usage: "Gunakan pada <button>, <input type=submit|button>, atau <a data-link>.",
    },
    {
      component: "Kartu & Metrik",
      classes: `.${p}-card, .${p}-card__head, .${p}-stat, .${p}-bento, .${p}-split`,
      usage: "Wadah konten resmi kit dengan permukaan, border, dan bayangan khas gaya.",
    },
    {
      component: "Form & Kontrol",
      classes: `.${p}-field, .${p}-input, .${p}-select, .${p}-textarea, .${p}-check, .${p}-radio, .${p}-switch`,
      usage: "Bungkus label dan kontrol form memakai kelas kit (atau pasangan .vk-field/.vk-input).",
    },
    {
      component: "Navigasi & Tab",
      classes: `.${p}-nav, .${p}-sidenav, .${p}-tab, .${p}-tabs, .${p}-accordion, .${p}-breadcrumb, .${p}-pagination`,
      usage: "Gunakan struktur navigasi bawaan kit untuk menu atas, samping, dan tab.",
    },
    {
      component: "Umpan balik & Badge",
      classes: `.${p}-alert, .${p}-badge, .${p}-chip, .${p}-toast, .${p}-modal, .vk-confirm`,
      usage: "Tandai blok state dengan data-state=\"empty|loading|error|success\".",
    },
    {
      component: "Tabel, Grafik & Pola",
      classes: `.${p}-table, .${p}-bars, .${p}-donut, .${p}-pattern-*, .vk-enter`,
      usage: "Gunakan pola latar pilihan atau kelas .vk-* untuk modal CRUD zero-JS.",
    },
  ] as const;
}

export const STYLE_KIT_CLASS_TABLE: readonly StyleKitClassEntry[] =
  buildKitClassTable("nb");

export function resolveEffectiveEffectLevel(params: {
  explicitLevel?: DesignEffectLevel | null;
  featureNames?: readonly string[];
}): DesignEffectLevel {
  if (params.explicitLevel) {
    return params.explicitLevel;
  }
  const joined = (params.featureNames ?? []).join(" ").toLowerCase();
  if (
    /\b(crud|kasir|pos|admin|laporan|report|inventaris|stok|pembukuan|akuntansi|tabel)\b/.test(
      joined,
    )
  ) {
    return "calm";
  }
  return "balanced";
}

export function buildCompactDnaSummary(slug: string): {
  shape_family: string;
  control_radius: string;
  card_radius: string;
  modal_radius: string;
  edge: string;
  surface: string;
  density: string;
  tab_style: string;
  table_style: string;
  nav_indicator: string;
  dropdown_style: string;
  sidebar_hover: string;
  icon_container: string;
  chart_bar_shape: string;
  modal_variant: string;
  composition_recipe: string;
} {
  const { dna } = resolveStyleKit(slug);
  return {
    shape_family: dna.shape.family,
    control_radius: dna.shape.control,
    card_radius: dna.shape.card,
    modal_radius: dna.shape.modal,
    edge: `${dna.edge.width} ${dna.edge.style}`,
    surface: dna.surface.kind,
    density: dna.density.mode,
    tab_style: dna.controls.tabStyle,
    table_style: dna.controls.tableStyle,
    nav_indicator: dna.controls.navIndicator,
    dropdown_style: `${dna.controls.dropdown.menuStyle}/${dna.controls.dropdown.optionHover}/${dna.controls.dropdown.selectedMark}`,
    sidebar_hover: `${dna.controls.sidebarHover.effect}/${dna.controls.sidebarHover.iconMotion}/${dna.controls.sidebarHover.activeStyle}`,
    icon_container: dna.icon.container,
    chart_bar_shape: dna.chart.barShape,
    modal_variant: dna.composition.modalVariant,
    composition_recipe: dna.composition.recipe,
  };
}

export function buildCrudPatternsContract(slug: string): {
  modal_variant: string;
  max_fields_in_modal: number;
  separate_modals_rule: string;
  production_a11y_note: string;
  create_snippet: string;
  update_snippet: string;
  create_edit_snippet: string;
  delete_confirm_snippet: string;
} {
  const kit = resolveStyleKit(slug);
  const p = kit.prefix;
  const createSnippet = `<a href="#modal-tambah-entri" class="${p}-btn ${p}-btn--primary vk-btn vk-btn--primary">Tambah data</a>
<div id="modal-tambah-entri" class="vk-modal" role="dialog" aria-modal="true" aria-labelledby="modal-tambah-entri-judul">
  <a href="#vk-close" class="vk-modal-backdrop" aria-label="Tutup dialog"></a>
  <div class="vk-modal-panel ${p}-card">
    <div class="vk-modal-head"><h2 id="modal-tambah-entri-judul">Tambah data baru</h2><a href="#vk-close" class="${p}-btn ${p}-btn--ghost ${p}-btn--sm vk-btn vk-btn--ghost vk-btn--sm">Tutup</a></div>
    <form class="vk-modal-body"><div class="vk-form-grid"><div class="vk-field ${p}-field"><label for="f-tambah-nama">Nama</label><input id="f-tambah-nama" class="vk-input ${p}-input" placeholder="Masukkan nama baru" data-sample required></div></div><div class="vk-modal-foot"><a href="#vk-close" class="${p}-btn vk-btn vk-btn--secondary">Batal</a><button type="submit" class="${p}-btn ${p}-btn--primary vk-btn vk-btn--primary">Simpan baru</button></div></form>
  </div>
</div>`;
  const updateSnippet = `<a href="#modal-ubah-entri" class="${p}-btn ${p}-btn--secondary vk-btn vk-btn--secondary">Ubah</a>
<div id="modal-ubah-entri" class="vk-modal" role="dialog" aria-modal="true" aria-labelledby="modal-ubah-entri-judul">
  <a href="#vk-close" class="vk-modal-backdrop" aria-label="Tutup dialog"></a>
  <div class="vk-modal-panel ${p}-card">
    <div class="vk-modal-head"><h2 id="modal-ubah-entri-judul">Ubah data</h2><a href="#vk-close" class="${p}-btn ${p}-btn--ghost ${p}-btn--sm vk-btn vk-btn--ghost vk-btn--sm">Tutup</a></div>
    <form class="vk-modal-body"><div class="vk-form-grid"><div class="vk-field ${p}-field"><label for="f-ubah-nama">Nama</label><input id="f-ubah-nama" class="vk-input ${p}-input" value="Contoh Nilai Terisi" data-sample required></div></div><div class="vk-modal-foot"><a href="#vk-close" class="${p}-btn vk-btn vk-btn--secondary">Batal</a><button type="submit" class="${p}-btn ${p}-btn--primary vk-btn vk-btn--primary">Simpan perubahan</button></div></form>
  </div>
</div>`;
  return {
    modal_variant: kit.dna.composition.modalVariant,
    max_fields_in_modal: 5,
    separate_modals_rule:
      "WAJIB pisahkan form modal Tambah (#modal-tambah-...) dan form modal Ubah (#modal-ubah-..., prefilled) sebagai elemen .vk-modal tersendiri, serta modal Hapus (#modal-hapus-...) memakai .vk-modal.vk-confirm. Pemicu boleh memakai <a href=\"#modal-...\"> atau <button type=\"button\" data-link=\"#modal-...\">.",
    production_a11y_note:
      "Pada pratinjau HTML statis, modal memakai pola :target (Esc didukung di kanvas, ekspor statis ditutup via tombol Tutup/backdrop). Pada kode produksi nyata, wajib gunakan elemen dialog aksesibel dengan focus trap, kembalikan fokus ke pemicu, dan dukungan Esc.",
    create_snippet: createSnippet,
    update_snippet: updateSnippet,
    create_edit_snippet: `${createSnippet}\n${updateSnippet}`,
    delete_confirm_snippet: `<a href="#modal-hapus-entri" class="${p}-btn ${p}-btn--ghost ${p}-btn--sm vk-btn vk-btn--danger">Hapus</a>
<div id="modal-hapus-entri" class="vk-modal vk-confirm" role="dialog" aria-modal="true" aria-labelledby="modal-hapus-judul">
  <a href="#vk-close" class="vk-modal-backdrop" aria-label="Tutup konfirmasi"></a>
  <div class="vk-modal-panel ${p}-card">
    <div class="vk-modal-head"><h2 id="modal-hapus-judul">Hapus item ini?</h2></div>
    <div class="vk-modal-body"><p>Sebutkan nama objek dan konsekuensi penghapusan secara jelas.</p></div>
    <div class="vk-modal-foot"><a href="#vk-close" class="${p}-btn vk-btn vk-btn--secondary">Batal</a><button type="button" class="vk-btn vk-btn--danger">Hapus item</button></div>
  </div>
</div>`,
  };
}

export function buildEffectBudgetForStyle(
  slug: string,
  level: DesignEffectLevel = "balanced",
): EffectBudget {
  const base = EFFECT_BUDGET_BY_LEVEL[level];
  const { dna } = resolveStyleKit(slug);
  return {
    ...base,
    maxAnimatedPerPage: Math.min(base.maxAnimatedPerPage, dna.composition.maxAnimated),
    maxElevatedPerPage: Math.min(base.maxElevatedPerPage, dna.composition.maxElevated),
    maxBlurSurfaces: Math.min(base.maxBlurSurfaces, dna.depth.blurMax),
    maxGlowElements: Math.min(base.maxGlowElements, dna.composition.maxGlow),
  };
}

export function buildCompactClassContract(slug: string): {
  version: string;
  kit_prefix: string;
  rule: string;
  classes: readonly StyleKitClassEntry[];
  icon_dialect: StyleKitSpec["iconDialect"];
  dials: StyleKitSpec["dials"];
  signature_blocks: readonly string[];
  patterns: ReadonlyArray<{ id: string; label: string; css_class: string }>;
  dna: ReturnType<typeof buildCompactDnaSummary>;
} {
  const kit = resolveStyleKit(slug);
  return {
    version: STYLE_KIT_VERSION,
    kit_prefix: `${kit.prefix}-`,
    rule: `Bangun komponen memakai kelas resmi kit (.${kit.prefix}-btn, .${kit.prefix}-card, .${kit.prefix}-input, .${kit.prefix}-badge, .${kit.prefix}-nav) atau kelas jembatan .vk-*. Jangan tulis ulang CSS dasar tombol/kartu/form.`,
    classes: buildKitClassTable(kit.prefix),
    icon_dialect: kit.iconDialect,
    dials: kit.dials,
    signature_blocks: kit.signatureBlocks,
    patterns: kit.patterns.map((p) => ({
      id: p.id,
      label: p.label,
      css_class: p.cssClass,
    })),
    dna: buildCompactDnaSummary(slug),
  };
}

export function buildStyleKitMarkdownSection(
  slug: string,
  effectLevel: DesignEffectLevel = "balanced",
  backgroundPattern?: string | null,
): string {
  const kit = resolveStyleKit(slug);
  const dnaSummary = buildCompactDnaSummary(slug);
  const budget = buildEffectBudgetForStyle(slug, effectLevel);
  const activePattern = resolveDesignUiStylePattern(kit.slug, backgroundPattern);
  const rows = buildKitClassTable(kit.prefix)
    .map((row) => `| ${row.component} | \`${row.classes}\` | ${row.usage} |`)
    .join("\n");

  return [
    "## Style Kit Resmi",
    "",
    `- **STYLE_KIT_VERSION:** \`${STYLE_KIT_VERSION}\``,
    `- **Prefix Kelas Kit:** \`.${kit.prefix}-*\` (plus kelas jembatan \`.vk-*\` untuk modal CRUD & layout)`,
    `- **Pola Latar Aktif:** \`${activePattern.id}\` (${activePattern.label}${activePattern.cssClass ? `, kelas \`${activePattern.cssClass}\`` : ""})`,
    `- **Dialek Ikon:** \`${kit.iconDialect}\` (wadah \`${dnaSummary.icon_container}\`)`,
    `- **Dials (Energy/Rhythm/Motion):** ${kit.dials.energy}/${kit.dials.rhythm}/${kit.dials.motion} (\`enter: ${kit.motion.enter}\`, \`hover: ${kit.motion.hover}\`, \`press: ${kit.motion.press}\`, \`ease: ${kit.motion.easeName}\`, ${kit.motion.fastMs}/${kit.motion.baseMs}/${kit.motion.slowMs}ms)`,
    `- **Blok Khas:** ${kit.signatureBlocks.map((b) => `\`${b}\``).join(", ")}`,
    `- **Alasan Desain:** Warna: ${kit.rationale.color} Tipografi: ${kit.rationale.type} Ikon: ${kit.rationale.icon} Kedalaman: ${kit.rationale.depth} Gerak: ${kit.rationale.motion}`,
    "",
    "### Style DNA & Anggaran Efek",
    "",
    `- **Bentuk & Tepi:** keluarga radius \`${dnaSummary.shape_family}\` (kontrol \`${dnaSummary.control_radius}\`, kartu \`${dnaSummary.card_radius}\`, modal \`${dnaSummary.modal_radius}\`), tepi \`${dnaSummary.edge}\`, permukaan \`${dnaSummary.surface}\`, densitas \`${dnaSummary.density}\`.`,
    `- **Kontrol & Grafik:** tab \`${dnaSummary.tab_style}\`, tabel \`${dnaSummary.table_style}\`, navigasi \`${dnaSummary.nav_indicator}\`, grafik batang \`${dnaSummary.chart_bar_shape}\`.`,
    `- **Resep Komposisi:** ${dnaSummary.composition_recipe}`,
    `- **Intensitas Efek (\`${budget.level}\`):** maks ${budget.maxAnimatedPerPage} elemen beranimasi, maks ${budget.maxElevatedPerPage} permukaan terelevasi, maks ${budget.maxBlurSurfaces} blur kaca, maks ${budget.maxGlowElements} glow aksen.`,
    "",
    buildMotionStackMarkdownSection(slug, effectLevel),
    "",
    "### Pola CRUD & Modal",
    "",
    `- **Varian Modal Gaya:** \`${dnaSummary.modal_variant}\` (otomatis menjadi bottom sheet di mobile dengan area aman \`--vk-safe-bottom\`).`,
    "- Gunakan `.vk-modal` + `.vk-form-grid` terpisah untuk form **Tambah** (`#modal-tambah-...`, input kosong), **Ubah** (`#modal-ubah-...`, input prefilled data contoh), dan **Hapus** (`#modal-hapus-...` memakai `.vk-modal.vk-confirm`) apabila <= 5 field; form panjang tetap di halaman penuh.",
    "- Hubungkan setiap tombol Tambah/Ubah/Hapus ke id modal terkait (`href=\"#modal-...\"` atau `data-link=\"#modal-...\"`), dan hubungkan tombol navigasi/submit antar-halaman memakai `data-link=\"page_key\"`.",
    "- Konfirmasi hapus wajib memakai `.vk-confirm`, menyebut objek dan konsekuensi, tombol bahaya spesifik, serta tombol Batal.",
    "- Catatan produksi: pratinjau HTML statis memakai `:target` (Esc didukung di kanvas); implementasi kode produksi wajib memakai dialog aksesibel dengan focus trap dan dukungan Esc.",
    "",
    `Bangun seluruh kontrol memakai kelas kit \`.${kit.prefix}-*\` (dan \`.vk-*\`) di bawah ini. Jangan menulis ulang CSS dasar tombol, kartu, atau form.`,
    "",
    "| Komponen | Kelas Kit | Aturan Pakai |",
    "|---|---|---|",
    rows,
  ].join("\n");
}
