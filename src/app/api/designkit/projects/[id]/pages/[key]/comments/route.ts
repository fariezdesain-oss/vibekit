import { NextResponse } from "next/server";
import {
  createDesignCommentTx,
  listDesignCommentsForProject,
} from "@/db/repositories/design-comments-repo";
import { apiError, isValidUuid, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { verifySameOriginMutation } from "@/lib/csrf";
import { createDesignCommentSchema } from "@/lib/schemas/design";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; key: string }> },
) {
  const session = await requireSession();
  if (!session) return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);

  const { id, key } = await context.params;
  if (!isValidUuid(id)) return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);

  const comments = await listDesignCommentsForProject({
    userId: session.user.id,
    projectId: id,
    pageKey: key,
  });
  if (!comments) return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);

  return NextResponse.json({ comments });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; key: string }> },
) {
  if (!verifySameOriginMutation(request.headers, request)) {
    return apiError("FORBIDDEN", "Permintaan dari origin lain ditolak.", 403);
  }

  const session = await requireSession();
  if (!session) return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);

  const { id, key } = await context.params;
  if (!isValidUuid(id)) return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = createDesignCommentSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Data komentar tidak valid.",
      400,
    );
  }

  const created = await createDesignCommentTx({
    userId: session.user.id,
    projectId: id,
    pageKey: key,
    vkId: parsed.data.vk_id,
    tag: parsed.data.tag,
    textSnippet: parsed.data.text_snippet,
    rect: parsed.data.rect,
    text: parsed.data.text,
  });

  if (!created.ok) {
    return apiError(
      created.code,
      created.message,
      created.code === "CONFLICT" ? 409 : 404,
    );
  }

  return NextResponse.json({ comment: created.comment }, { status: 201 });
}

