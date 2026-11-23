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

export const STYLE_KIT_CLASS_TABLE: readonly StyleKitClassEntry[] = [
  {
    component: "Tombol",
    classes:
      ".vk-btn, .vk-btn--primary, .vk-btn--secondary, .vk-btn--ghost, .vk-btn--danger, .vk-btn--icon, .vk-btn--sm|--md|--lg|--loading",
    usage: "Wajib pada <button>, <input type=submit|button>, atau <a data-link>.",
  },
  {
    component: "Kartu & Metrik",
    classes: ".vk-card, .vk-card--flat, .vk-card--raised, .vk-stat, .vk-list-item",
    usage: "Wadah konten berlatar permukaan sendiri dengan padding & elevasi gaya.",
  },
  {
    component: "Form & Grid Form",
    classes:
      ".vk-form-grid, .vk-field, .vk-field-label, .vk-input-group, .vk-input, .vk-select, .vk-dropdown (.vk-dropdown-trigger, .vk-dropdown-menu, .vk-dropdown-option), .vk-textarea, .vk-check, .vk-radio, .vk-switch, .vk-range, .vk-field-help, .vk-field-error",
    usage: "Bungkus label + kontrol + bantuan/galat di .vk-field; gunakan .vk-dropdown untuk pilihan bergaya dan .vk-form-grid di dalam modal.",
  },
  {
    component: "Modal & CRUD",
    classes:
      ".vk-modal, .vk-modal-backdrop, .vk-modal-panel, .vk-modal-head, .vk-modal-body, .vk-modal-foot, .vk-sheet, .vk-confirm",
    usage: "Buka via <a href=\"#modal-...\">, tutup via <a href=\"#vk-close\">; maksimal 5 field di modal.",
  },
  {
    component: "Navigasi",
    classes:
      ".vk-nav, .vk-sidebar, .vk-breadcrumb, .vk-pagination, .vk-segmented, .vk-tabs (.vk-tab-input, .vk-tab-label, .vk-tab-panel), .vk-accordion",
    usage: "Tab CSS memakai input[type=radio]+label; akordeon memakai <details>/<summary>.",
  },
  {
    component: "Umpan balik & State",
    classes:
      ".vk-alert (--info|--success|--warning|--danger), .vk-badge, .vk-chip, .vk-toast, .vk-tooltip, .vk-dialog-preview, .vk-state, .vk-spinner",
    usage: "Tandai blok state dengan data-state=\"empty|loading|error|success\".",
  },
  {
    component: "Tabel, Grafik & Tata Letak",
    classes:
      ".vk-table, .vk-chart, .vk-bar, .vk-progress, .vk-enter, .vk-stack, .vk-cluster, .vk-split, .vk-grid",
    usage: "Grafik memakai var(--vk-chart-1..4) dan --v: n; masuk bertahap memakai --i.",
  },
] as const;

export function resolveEffectiveEffectLevel(params: {
  explicitLevel?: DesignEffectLevel | null;
  featureNames?: readonly string[];
}): DesignEffectLevel {
  if (params.explicitLevel) {
    return params.explicitLevel;
  }
  const joined = (params.featureNames ?? []).join(" ").toLowerCase();
  if (/\b(crud|kasir|pos|admin|laporan|report|inventaris|stok|pembukuan|akuntansi|tabel)\b/.test(joined)) {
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
  production_a11y_note: string;
  create_edit_snippet: string;
  delete_confirm_snippet: string;
} {
  const { dna } = resolveStyleKit(slug);
  return {
    modal_variant: dna.composition.modalVariant,
    max_fields_in_modal: 5,
    production_a11y_note:
      "Pada pratinjau HTML statis, modal memakai pola :target (Esc didukung di kanvas, ekspor statis ditutup via tombol Tutup/backdrop). Pada kode produksi nyata, wajib gunakan elemen dialog aksesibel dengan focus trap, kembalikan fokus ke pemicu, dan dukungan Esc.",
    create_edit_snippet: `<a href="#modal-entri" class="vk-btn vk-btn--primary">Tambah data</a>
<div id="modal-entri" class="vk-modal" role="dialog" aria-modal="true" aria-labelledby="modal-entri-judul">
  <a href="#vk-close" class="vk-modal-backdrop" aria-label="Tutup dialog"></a>
  <div class="vk-modal-panel">
    <div class="vk-modal-head"><h2 id="modal-entri-judul">Tambah data</h2><a href="#vk-close" class="vk-btn vk-btn--ghost vk-btn--sm">Tutup</a></div>
    <form class="vk-modal-body"><div class="vk-form-grid"><div class="vk-field"><label for="f-nama">Nama</label><input id="f-nama" class="vk-input" required></div></div><div class="vk-modal-foot"><a href="#vk-close" class="vk-btn vk-btn--secondary">Batal</a><button type="submit" class="vk-btn vk-btn--primary">Simpan</button></div></form>
  </div>
</div>`,
    delete_confirm_snippet: `<div id="modal-hapus" class="vk-modal vk-confirm" role="dialog" aria-modal="true" aria-labelledby="modal-hapus-judul">
  <a href="#vk-close" class="vk-modal-backdrop" aria-label="Tutup konfirmasi"></a>
  <div class="vk-modal-panel">
    <div class="vk-modal-head"><h2 id="modal-hapus-judul">Hapus item ini?</h2></div>
    <div class="vk-modal-body"><p>Sebutkan nama objek dan konsekuensi penghapusan secara jelas.</p></div>
    <div class="vk-modal-foot"><a href="#vk-close" class="vk-btn vk-btn--secondary">Batal</a><button type="button" class="vk-btn vk-btn--danger">Hapus item</button></div>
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
  rule: string;
  classes: readonly StyleKitClassEntry[];
  icon_dialect: StyleKitSpec["iconDialect"];
  dials: StyleKitSpec["dials"];
  signature_blocks: readonly string[];
  dna: ReturnType<typeof buildCompactDnaSummary>;
} {
  const kit = resolveStyleKit(slug);
  return {
    version: STYLE_KIT_VERSION,
    rule: "Bangun dengan kelas kit (.vk-btn, .vk-card, .vk-field, .vk-modal, dll.). Jangan tulis ulang CSS tombol/kartu/form. CSS kustom hanya untuk tata letak. Ikon hanya dari icon_library.",
    classes: STYLE_KIT_CLASS_TABLE,
    icon_dialect: kit.iconDialect,
    dials: kit.dials,
    signature_blocks: kit.signatureBlocks,
    dna: buildCompactDnaSummary(slug),
  };
}

export function buildStyleKitMarkdownSection(
  slug: string,
  effectLevel: DesignEffectLevel = "balanced",
): string {
  const kit = resolveStyleKit(slug);
  const dnaSummary = buildCompactDnaSummary(slug);
  const budget = buildEffectBudgetForStyle(slug, effectLevel);
  const rows = STYLE_KIT_CLASS_TABLE.map(
    (row) => `| ${row.component} | \`${row.classes}\` | ${row.usage} |`,
  ).join("\n");

  return [
    "## Style Kit",
    "",
    `- **STYLE_KIT_VERSION:** \`${STYLE_KIT_VERSION}\``,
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
    "- Gunakan `.vk-modal` + `.vk-form-grid` untuk form <= 5 field; form panjang tetap di halaman penuh.",
    "- Konfirmasi hapus wajib memakai `.vk-confirm`, menyebut objek dan konsekuensi, tombol bahaya spesifik, serta tombol Batal.",
    "- Catatan produksi: pratinjau HTML statis memakai `:target` (Esc didukung di kanvas); implementasi kode produksi wajib memakai dialog aksesibel dengan focus trap dan dukungan Esc.",
    "",
    "Bangun seluruh kontrol memakai kelas kit (`#vk-kit`) di bawah ini. Jangan menulis ulang CSS dasar tombol, kartu, atau form; CSS kustom cukup untuk tata letak halaman.",
    "",
    "| Komponen | Kelas Kit | Aturan Pakai |",
    "|---|---|---|",
    rows,
  ].join("\n");
}
