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
