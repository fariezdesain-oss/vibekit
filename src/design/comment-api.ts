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

export async function submitAreaComment(params: {
  projectId: string;
  pageKey: string;
  element: Pick<SelectedElementPayload, "vk_id" | "tag" | "text" | "rect">;
  text: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const res = await fetch(
      `/api/designkit/projects/${encodeURIComponent(params.projectId)}/pages/${encodeURIComponent(params.pageKey)}/comments`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vk_id: params.element.vk_id,
          tag: params.element.tag,
          text_snippet: params.element.text.slice(0, 80),
          rect: params.element.rect,
          text: params.text.trim(),
        }),
      },
    );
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
