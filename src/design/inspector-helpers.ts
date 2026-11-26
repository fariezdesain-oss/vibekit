import { z } from "zod";
import type { DesignPageViewItem } from "@/components/design/PlanEditor";

export const elementRectSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
});

export const areaAncestorSchema = z.object({
  vk_id: z.string().min(1).max(60),
  tag: z.string().min(1).max(40),
  area_label: z.string().min(1).max(80),
  text: z.string().max(120),
  rect: elementRectSchema,
});

export const vkSelectMessageSchema = z.object({
  type: z.literal("vk-select"),
  vk_id: z.string().min(1).max(60),
  tag: z.string().min(1).max(40),
  area_label: z.string().max(80).optional(),
  text: z.string().max(120),
  rect: elementRectSchema,
  ancestors: z.array(areaAncestorSchema).max(10).optional(),
  multi: z.boolean().optional(),
});

export const dummyFieldEntrySchema = z.object({
  label: z.string().min(1).max(80),
  value: z.string().max(160),
});

export const vkActionMessageSchema = z.object({
  type: z.literal("vk-action"),
  kind: z.enum(["submit", "link", "button"]),
  label: z.string().min(1).max(120),
  target: z.string().max(160).nullable(),
  vk_id: z.string().min(1).max(60),
  tag: z.string().min(1).max(40),
  rect: elementRectSchema,
  dummyData: z.array(dummyFieldEntrySchema).max(12),
});

export const vkWheelMessageSchema = z.object({
  type: z.literal("vk-wheel"),
  deltaX: z.number(),
  deltaY: z.number(),
  deltaMode: z.number(),
  shiftKey: z.boolean(),
  ctrlKey: z.boolean(),
  metaKey: z.boolean(),
  clientX: z.number(),
  clientY: z.number(),
});

export const vkFrameClickMessageSchema = z.object({
  type: z.literal("vk-frame-click"),
});

export const vkPanMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("vk-pan-start"),
    clientX: z.number().optional(),
    clientY: z.number().optional(),
    screenX: z.number().optional(),
    screenY: z.number().optional(),
  }),
  z.object({
    type: z.literal("vk-pan-move"),
    clientX: z.number().optional(),
    clientY: z.number().optional(),
    screenX: z.number().optional(),
    screenY: z.number().optional(),
  }),
  z.object({
    type: z.literal("vk-pan-end"),
  }),
]);

export const vkKeydownMessageSchema = z.object({
  type: z.literal("vk-keydown"),
  key: z.string().max(32),
  code: z.string().max(32),
  shiftKey: z.boolean().optional(),
  ctrlKey: z.boolean().optional(),
  metaKey: z.boolean().optional(),
  altKey: z.boolean().optional(),
});

export const vkKeyupMessageSchema = z.object({
  type: z.literal("vk-keyup"),
  code: z.string().max(32),
});

export type ElementRect = z.infer<typeof elementRectSchema>;
export type AreaAncestorItem = z.infer<typeof areaAncestorSchema>;
export type SelectedElementPayload = z.infer<typeof vkSelectMessageSchema>;
export type DummyActionPayload = z.infer<typeof vkActionMessageSchema>;
export type IframeWheelPayload = z.infer<typeof vkWheelMessageSchema>;
export type IframePanPayload = z.infer<typeof vkPanMessageSchema>;
export type IframeKeydownPayload = z.infer<typeof vkKeydownMessageSchema>;
export type IframeKeyupPayload = z.infer<typeof vkKeyupMessageSchema>;

export const MAX_MULTI_SELECT_AREAS = 10;

export interface PendingAreaTargets {
  pageKey: string;
  elements: SelectedElementPayload[];
  activeIndex: number;
}

/**
 * Applies a single or multi-select (Ctrl/Cmd+Click or mobile long-press) element
 * selection to the active DesignKit comment target list within one page.
 */
export function applyElementSelection(
  current: PendingAreaTargets | null,
  incomingPageKey: string,
  incomingElement: SelectedElementPayload,
): { next: PendingAreaTargets | null; limitReached: boolean } {
  if (!incomingElement.multi) {
    return {
      next: {
        pageKey: incomingPageKey,
        elements: [incomingElement],
        activeIndex: 0,
      },
      limitReached: false,
    };
  }

  if (!current || current.pageKey !== incomingPageKey) {
    return {
      next: {
        pageKey: incomingPageKey,
        elements: [incomingElement],
        activeIndex: 0,
      },
      limitReached: false,
    };
  }

  const existingIdx = current.elements.findIndex(
    (el) => el.vk_id === incomingElement.vk_id,
  );
  if (existingIdx >= 0) {
    const remaining = current.elements.filter(
      (el) => el.vk_id !== incomingElement.vk_id,
    );
    if (remaining.length === 0) {
      return { next: null, limitReached: false };
    }
    const nextActiveIndex = Math.min(current.activeIndex, remaining.length - 1);
    return {
      next: {
        pageKey: current.pageKey,
        elements: remaining,
        activeIndex: nextActiveIndex,
      },
      limitReached: false,
    };
  }

  if (current.elements.length >= MAX_MULTI_SELECT_AREAS) {
    return { next: current, limitReached: true };
  }

  const nextElements = [...current.elements, incomingElement];
  return {
    next: {
      pageKey: current.pageKey,
      elements: nextElements,
      activeIndex: nextElements.length - 1,
    },
    limitReached: false,
  };
}

/**
 * Removes a single selected area by vk_id from the pending multi-area list.
 */
export function removeSelectedAreaByVkId(
  current: PendingAreaTargets | null,
  vkId: string,
): PendingAreaTargets | null {
  if (!current) return null;
  const remaining = current.elements.filter((el) => el.vk_id !== vkId);
  if (remaining.length === 0) return null;
  return {
    pageKey: current.pageKey,
    elements: remaining,
    activeIndex: Math.min(current.activeIndex, remaining.length - 1),
  };
}

/**
 * Updates the active element's semantic scope (e.g. from ancestor pills) while
 * keeping selected vk_ids deduplicated.
 */
export function replaceActiveElementScope(
  current: PendingAreaTargets | null,
  updatedElement: SelectedElementPayload,
): PendingAreaTargets | null {
  if (!current || current.elements.length === 0) return current;
  const safeIndex = Math.max(
    0,
    Math.min(current.activeIndex, current.elements.length - 1),
  );
  const replaced = current.elements.map((el, idx) =>
    idx === safeIndex ? updatedElement : el,
  );
  const seen = new Set<string>();
  const deduped: SelectedElementPayload[] = [];
  for (const el of replaced) {
    if (seen.has(el.vk_id)) continue;
    seen.add(el.vk_id);
    deduped.push(el);
  }
  const nextActiveIdx = Math.max(
    0,
    deduped.findIndex((el) => el.vk_id === updatedElement.vk_id),
  );
  return {
    pageKey: current.pageKey,
    elements: deduped,
    activeIndex: nextActiveIdx,
  };
}

const SEMANTIC_AREA_LABELS: Record<string, string> = {
  header: "Area Header",
  nav: "Area Navigasi",
  footer: "Area Footer",
  form: "Area Form",
  section: "Area Bagian",
  article: "Area Kartu",
  aside: "Area Sidebar",
  table: "Area Tabel",
  main: "Area Konten Utama",
  button: "Tombol",
  a: "Tautan",
  input: "Input Form",
  textarea: "Input Teks",
  select: "Pilihan Dropdown",
  h1: "Area Font: Judul (H1)",
  h2: "Area Font: Subjudul (H2)",
  h3: "Area Font: Subjudul (H3)",
  h4: "Area Font: Subjudul (H4)",
  h5: "Area Font: Subjudul (H5)",
  h6: "Area Font: Subjudul (H6)",
  p: "Area Font: Paragraf",
  span: "Area Font: Teks",
  label: "Area Font: Label",
  small: "Area Font: Keterangan",
  strong: "Area Font: Teks Tebal",
  em: "Area Font: Teks Miring",
  code: "Area Font: Kode",
  blockquote: "Area Font: Kutipan",
  svg: "Area Ikon SVG",
  img: "Area Gambar",
  thead: "Area Header Tabel",
  tbody: "Area Isi Tabel",
  tr: "Area Baris Tabel",
  th: "Area Kolom Tabel",
  td: "Area Sel Tabel",
  ul: "Area Daftar",
  ol: "Area Daftar",
  li: "Area Item Daftar",
  badge: "Area Badge / Status",
};

const BADGE_CLASS_RE =
  /\b(?:vk-badge|vk-chip|badge|pill|chip|status-tag)\b|(?:^|[-_\s])(badge|chip|pill)(?:$|[-_\s])/;
const ICON_WRAP_CLASS_RE =
  /\b(?:vk-icon|icon-wrap|svg-wrap|avatar)\b|(?:^|[-_\s])(icon|logo)(?:$|[-_\s])/;

/**
 * Produces a concise human-readable Indonesian UI region label for Stitch-style
 * area highlighting and comment targeting.
 */
export function describeSemanticAreaLabel(
  tagName: string,
  classAttr: string = "",
): string {
  const tag = tagName.trim().toLowerCase();
  const cls = classAttr.toLowerCase();

  if (
    (tag === "span" || tag === "div" || tag === "badge") &&
    BADGE_CLASS_RE.test(cls)
  ) {
    return "Area Badge / Status";
  }
  if ((tag === "span" || tag === "div") && ICON_WRAP_CLASS_RE.test(cls)) {
    return "Area Wadah Ikon";
  }

  const explicit = SEMANTIC_AREA_LABELS[tag];
  if (explicit) return explicit;

  if (/header|topbar|navbar|appbar/.test(cls)) return "Area Header";
  if (/hero|banner/.test(cls)) return "Area Hero";
  if (/sidebar|drawer/.test(cls)) return "Area Sidebar";
  if (/footer/.test(cls)) return "Area Footer";
  if (/card|panel|tile/.test(cls)) return "Area Kartu";
  if (/toolbar|actions|cta/.test(cls)) return "Area Tombol Aksi";
  if (/stat|metric|kpi/.test(cls)) return "Area Ringkasan";
  if (/modal|dialog/.test(cls)) return "Area Dialog";
  return `Elemen <${tag}>`;
}

function normalizeTokenText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9/]+/g, " ")
    .trim();
}

/**
 * Matches a clicked dummy button/link target or label against planned pages in
 * the DesignKit project so the user sees exactly where navigation leads.
 * Excludes currentPageKey from keyword fallback so a button never self-matches.
 */
export function resolveDummyTargetPage(
  action: Pick<DummyActionPayload, "target" | "label" | "kind">,
  pages: readonly DesignPageViewItem[],
  currentPageKey?: string,
): {
  targetPage: DesignPageViewItem | null;
  routeSummary: string;
} {
  const rawTarget = action.target?.trim() ?? "";

  if (rawTarget.startsWith("#")) {
    return {
      targetPage: null,
      routeSummary: `Menggulir ke bagian ${rawTarget} pada halaman ini (simulasi pratinjau)`,
    };
  }

  if (rawTarget) {
    const cleanTarget = rawTarget
      .split(/[?#]/)[0]!
      .replace(/^\.\//, "/")
      .trim();
    const normalizedTarget =
      (cleanTarget.startsWith("/") ? cleanTarget : `/${cleanTarget}`)
        .replace(/\/+$/, "")
        .toLowerCase() || "/";
    const normalizedSlug = cleanTarget
      .replace(/^\/+|\/+$/g, "")
      .toLowerCase();

    const exactRoute = pages.find(
      (p) => (p.route.replace(/\/+$/, "").toLowerCase() || "/") === normalizedTarget,
    );
    if (exactRoute) {
      return {
        targetPage: exactRoute,
        routeSummary: `Mengarah ke halaman "${exactRoute.title}" (${exactRoute.route})`,
      };
    }

    const byKey = pages.find(
      (p) =>
        `/${p.key.toLowerCase()}` === normalizedTarget ||
        p.key.toLowerCase() === normalizedSlug,
    );
    if (byKey) {
      return {
        targetPage: byKey,
        routeSummary: `Mengarah ke halaman "${byKey.title}" (${byKey.route})`,
      };
    }

    return {
      targetPage: null,
      routeSummary: `Mengarah ke rute ${rawTarget} (simulasi pratinjau)`,
    };
  }

  const labelTokens = normalizeTokenText(action.label)
    .split(/\s+/)
    .filter((w) => w.length >= 4);

  if (labelTokens.length > 0) {
    let bestPage: DesignPageViewItem | null = null;
    let bestScore = 0;

    for (const page of pages) {
      if (currentPageKey && page.key === currentPageKey) continue;
      const haystack = normalizeTokenText(`${page.title} ${page.route} ${page.key}`);
      let score = 0;
      for (const token of labelTokens) {
        if (haystack.includes(token)) score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        bestPage = page;
      }
    }

    if (bestPage && bestScore > 0) {
      return {
        targetPage: bestPage,
        routeSummary: `Mengarah ke halaman "${bestPage.title}" (${bestPage.route})`,
      };
    }
  }

  return {
    targetPage: null,
    routeSummary:
      action.kind === "submit"
        ? `Memproses pengiriman "${action.label}" dengan data dummy (simulasi lokal)`
        : `Simulasi aksi "${action.label}" (belum ada halaman tujuan terkait di DesignKit)`,
  };
}

/**
 * Ensures every clicked control displays concrete dummy simulation entries,
 * synthesizing non-form action details when no form inputs exist nearby.
 */
export function buildDummyActionPreviewEntries(
  action: Pick<DummyActionPayload, "kind" | "label" | "target" | "dummyData">,
): Array<{ label: string; value: string }> {
  if (action.dummyData.length > 0) {
    return action.dummyData;
  }

  return [
    {
      label: "Jenis Interaksi",
      value:
        action.kind === "link"
          ? "Navigasi Tautan"
          : action.kind === "submit"
            ? "Kirim Form"
            : "Aksi Tombol",
    },
    {
      label: "Target Rute",
      value: action.target?.trim() || "Simulasi alur UI lokal",
    },
    {
      label: "Status Simulasi",
      value: "Respon dummy sukses (200 OK)",
    },
  ];
}
