import type { SelectedElementPayload } from "@/design/inspector-helpers";
import {
  AppFetchError,
  DEFAULT_MUTATION_TIMEOUT_MS,
  fetchWithTimeout,
  notifySessionExpired,
  readApiErrorMessage,
} from "@/lib/http-client";

export const QUICK_REVISION_CHIPS = [
  "Lebih ringkas",
  "Perbaiki jarak",
  "Ubah warna",
] as const;

export type CraftRevisionGroup = "steer" | "review";

export interface CraftRevisionPreset {
  id:
    | "distill"
    | "polish"
    | "bolder"
    | "quieter"
    | "typeset"
    | "colorize"
    | "layout"
    | "clarify"
    | "audit"
    | "harden";
  tag: string;
  label: string;
  group: CraftRevisionGroup;
  description: string;
  instruction: string;
}

export const CRAFT_REVISION_PRESETS: readonly CraftRevisionPreset[] = [
  {
    id: "distill",
    tag: "[Distill]",
    label: "Sederhanakan",
    group: "steer",
    description:
      "Kurangi noise visual, hapus kartu bersarang/dekorasi berlebihan, dan perkuat fokus utama.",
    instruction:
      "[Distill] Kurangi noise visual, hapus kartu bersarang atau dekorasi berlebihan, dan perkuat hierarki konten utama",
  },
  {
    id: "polish",
    tag: "[Polish]",
    label: "Poles akhir",
    group: "steer",
    description:
      "Rapikan spasi, kesejajaran elemen, kontras, dan detail hover/focus siap klien.",
    instruction:
      "[Polish] Rapikan spasi, kesejajaran elemen, kontras, serta detail state hover/focus agar siap presentasi klien",
  },
  {
    id: "bolder",
    tag: "[Bolder]",
    label: "Lebih berani",
    group: "steer",
    description:
      "Tingkatkan kontras hierarki, skala heading utama, dan daya tarik focal point.",
    instruction:
      "[Bolder] Tingkatkan kontras hierarki, ukuran judul utama, dan daya tarik focal point agar tampilan tidak datar",
  },
  {
    id: "quieter",
    tag: "[Quieter]",
    label: "Lebih tenang",
    group: "steer",
    description:
      "Turunkan intensitas warna/efek/bayangan agar konten dan data lebih nyaman dipindai.",
    instruction:
      "[Quieter] Turunkan intensitas warna, efek, dan bayangan agar konten serta data lebih nyaman dipindai",
  },
  {
    id: "typeset",
    tag: "[Typeset]",
    label: "Rapikan tipografi",
    group: "steer",
    description:
      "Perbaiki skala heading, pasangan font, lebar kolom <= 68ch, dan line-height.",
    instruction:
      "[Typeset] Perbaiki skala heading, pasangan font, lebar kolom baca (<= 68ch), dan line-height teks",
  },
  {
    id: "colorize",
    tag: "[Colorize]",
    label: "Selaraskan warna",
    group: "steer",
    description:
      "Perkuat token --vk-*, netral bernuansa, dan 1 aksen terarah dengan kontras >= 4.5:1.",
    instruction:
      "[Colorize] Perkuat sistem warna memakai token --vk-*, netral bernuansa, dan satu aksen terarah dengan kontras >= 4.5:1",
  },
  {
    id: "layout",
    tag: "[Layout]",
    label: "Rapikan tata letak",
    group: "steer",
    description:
      "Perbaiki ritme spasi, grid responsif, dan whitespace antar-bagian.",
    instruction:
      "[Layout] Perbaiki ritme spasi, struktur grid responsif, dan keseimbangan whitespace antar-bagian",
  },
  {
    id: "clarify",
    tag: "[Clarify]",
    label: "Perjelas teks & state",
    group: "review",
    description:
      "Ganti copy generik/data klise dan lengkapi pesan empty/loading/error yang jelas.",
    instruction:
      "[Clarify] Ganti copy generik atau data klise menjadi Bahasa Indonesia spesifik dan lengkapi pesan empty/loading/error yang informatif",
  },
  {
    id: "audit",
    tag: "[Audit]",
    label: "Audit A11y & mobile",
    group: "review",
    description:
      "Cek navigasi keyboard, kontras >= 4.5:1, label form, target sentuh >= 44px, dan bebas overflow.",
    instruction:
      "[Audit] Periksa aksesibilitas keyboard, kontras >= 4.5:1, label form, ukuran sentuh >= 44px, dan bebas overflow di ponsel",
  },
  {
    id: "harden",
    tag: "[Harden]",
    label: "Uji edge case",
    group: "review",
    description:
      "Tangani teks panjang, angka besar, daftar kosong, dan dialog konfirmasi.",
    instruction:
      "[Harden] Tangani teks sangat panjang, angka besar, daftar kosong, serta dialog konfirmasi agar layout tidak pecah",
  },
] as const;

export const FEATURED_CRAFT_PRESET_IDS: readonly CraftRevisionPreset["id"][] = [
  "distill",
  "polish",
  "layout",
  "audit",
];

export function applyCraftRevisionPreset(
  draft: string,
  preset: CraftRevisionPreset,
  maxLen = MAX_COMMENT_DRAFT_LENGTH,
): string {
  const trimmed = draft.trim();
  if (!trimmed) {
    return `${preset.instruction}. `.slice(0, Math.max(0, maxLen));
  }
  if (trimmed.includes(preset.tag)) {
    return draft.slice(0, Math.max(0, maxLen));
  }
  const combined = `${trimmed}. ${preset.instruction}`;
  if (combined.length <= maxLen) {
    return combined;
  }
  const suffix = `. ${preset.tag} ${preset.label}`;
  return `${trimmed.slice(0, Math.max(0, maxLen - suffix.length))}${suffix}`.slice(
    0,
    maxLen,
  );
}

export const WHOLE_PAGE_COMMENT_VK_ID = "frame" as const;
export const MAX_COMMENT_DRAFT_LENGTH = 500;

export function isElementCommentVkId(
  vkId: string | null | undefined,
): vkId is string {
  return Boolean(
    vkId && vkId !== WHOLE_PAGE_COMMENT_VK_ID && vkId !== "__page__",
  );
}

export function appendQuickRevisionChip(
  draft: string,
  chip: string,
  maxLen = MAX_COMMENT_DRAFT_LENGTH,
): string {
  const next = draft.trim() ? `${draft.trim()}. ${chip}` : `${chip}: `;
  return next.slice(0, Math.max(0, maxLen));
}

export type AreaCommentTargetInput = Pick<
  SelectedElementPayload,
  "vk_id" | "tag" | "text" | "rect"
>;

export async function submitAreaComment(params: {
  projectId: string;
  pageKey: string;
  element?: AreaCommentTargetInput;
  elements?: readonly AreaCommentTargetInput[];
  text: string;
  files?: readonly File[];
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const targets =
    params.elements && params.elements.length > 0
      ? [...params.elements]
      : params.element
        ? [params.element]
        : [];
  if (targets.length === 0) {
    return { ok: false, message: "Pilih minimal 1 area untuk dikomentari." };
  }

  try {
    const endpoint = `/api/designkit/projects/${encodeURIComponent(params.projectId)}/pages/${encodeURIComponent(params.pageKey)}/comments`;
    const hasFiles = Boolean(params.files && params.files.length > 0);
    const isBatch = targets.length > 1;
    let res: Response;

    if (hasFiles && params.files) {
      const formData = new FormData();
      if (isBatch) {
        formData.append(
          "targets",
          JSON.stringify(
            targets.map((el) => ({
              vk_id: el.vk_id,
              tag: el.tag,
              text_snippet: el.text.slice(0, 80),
              rect: el.rect,
            })),
          ),
        );
      } else {
        const single = targets[0]!;
        formData.append("vk_id", single.vk_id);
        formData.append("tag", single.tag);
        formData.append("text_snippet", single.text.slice(0, 80));
        formData.append("rect", JSON.stringify(single.rect));
      }
      formData.append("text", params.text.trim());
      for (const file of params.files) {
        formData.append("files", file);
      }
      res = await fetchWithTimeout(
        endpoint,
        {
          method: "POST",
          body: formData,
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
    } else if (isBatch) {
      res = await fetchWithTimeout(
        endpoint,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targets: targets.map((el) => ({
              vk_id: el.vk_id,
              tag: el.tag,
              text_snippet: el.text.slice(0, 80),
              rect: el.rect,
            })),
            text: params.text.trim(),
          }),
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
    } else {
      const single = targets[0]!;
      res = await fetchWithTimeout(
        endpoint,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            vk_id: single.vk_id,
            tag: single.tag,
            text_snippet: single.text.slice(0, 80),
            rect: single.rect,
            text: params.text.trim(),
          }),
        },
        DEFAULT_MUTATION_TIMEOUT_MS,
      );
    }

    if (res.status === 401) {
      notifySessionExpired();
      return {
        ok: false,
        message: "Sesi login Anda telah berakhir. Silakan masuk kembali.",
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        message: await readApiErrorMessage(res, "Gagal menambah komentar."),
      };
    }
    return { ok: true };
  } catch (err) {
    if (err instanceof AppFetchError && err.kind === "timeout") {
      return {
        ok: false,
        message: "Permintaan ke server melebihi batas waktu. Coba lagi.",
      };
    }
    return { ok: false, message: "Gagal terhubung ke server." };
  }
}
