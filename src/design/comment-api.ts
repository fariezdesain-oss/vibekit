import type { SelectedElementPayload } from "@/design/inspector-helpers";
import { readApiErrorMessage } from "@/lib/http-client";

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
      res = await fetch(endpoint, {
        method: "POST",
        body: formData,
      });
    } else if (isBatch) {
      res = await fetch(endpoint, {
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
      });
    } else {
      const single = targets[0]!;
      res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vk_id: single.vk_id,
          tag: single.tag,
          text_snippet: single.text.slice(0, 80),
          rect: single.rect,
          text: params.text.trim(),
        }),
      });
    }

    if (!res.ok) {
      return {
        ok: false,
        message: await readApiErrorMessage(res, "Gagal menambah komentar."),
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: "Gagal terhubung ke server." };
  }
}
