import { NextResponse } from "next/server";
import {
  MAX_COMMENT_ATTACHMENTS,
  MAX_COMMENT_ATTACHMENT_BYTES,
  MAX_COMMENT_ATTACHMENTS_REQUEST_BYTES,
  validateAndExtractCommentAttachment,
} from "@/core/design-comment-attachments";
import { formatReferenceBytes } from "@/core/design-references";
import {
  createDesignCommentsBatchTx,
  createDesignCommentTx,
  listDesignCommentsForProject,
  type CommentAttachmentInsertInput,
} from "@/db/repositories/design-comments-repo";
import { apiError, isValidUuid, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { verifySameOriginMutation } from "@/lib/csrf";
import { readFormDataWithLimit } from "@/lib/multipart-limit";
import { buildRateLimitHeaders, checkRateLimit } from "@/lib/ratelimit";
import {
  kebabKeySchema,
  parseCreateDesignCommentPayload,
} from "@/lib/schemas/design";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; key: string }> },
) {
  const session = await requireSession();
  if (!session) return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);

  const { id, key } = await context.params;
  if (!isValidUuid(id)) return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);
  const parsedKey = kebabKeySchema.safeParse(key);
  if (!parsedKey.success) {
    return apiError("VALIDATION_FAILED", "Key halaman tidak valid.", 400);
  }

  const comments = await listDesignCommentsForProject({
    userId: session.user.id,
    projectId: id,
    pageKey: parsedKey.data,
  });
  if (!comments) return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);

  return NextResponse.json(
    { comments },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; key: string }> },
) {
  if (!verifySameOriginMutation(request.headers, request)) {
    return apiError("FORBIDDEN", "Permintaan dari origin lain ditolak.", 403);
  }

  const session = await requireSession({ disableCookieCache: true });
  if (!session) return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);

  const rate = await checkRateLimit(`design-comment:${session.user.id}`, {
    limit: 60,
    window: "1 m",
    prefix: "vibekit:design:comments",
  });
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Terlalu banyak pengiriman komentar. Tunggu sebentar lalu coba lagi.",
        },
      },
      { status: 429, headers: buildRateLimitHeaders(rate.resetAt) },
    );
  }

  const { id, key } = await context.params;
  if (!isValidUuid(id)) return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);
  const parsedKey = kebabKeySchema.safeParse(key);
  if (!parsedKey.success) {
    return apiError("VALIDATION_FAILED", "Key halaman tidak valid.", 400);
  }

  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  let rawPayload: unknown;
  const parsedAttachments: CommentAttachmentInsertInput[] = [];

  if (contentType.includes("multipart/form-data")) {
    const contentLengthRaw = request.headers.get("content-length");
    if (contentLengthRaw) {
      const contentLength = Number(contentLengthRaw);
      if (
        Number.isFinite(contentLength) &&
        contentLength > MAX_COMMENT_ATTACHMENTS_REQUEST_BYTES
      ) {
        return apiError(
          "VALIDATION_FAILED",
          `Ukuran total unggahan melebihi batas maksimal ${formatReferenceBytes(MAX_COMMENT_ATTACHMENTS_REQUEST_BYTES)}.`,
          413,
        );
      }
    }

    const formResult = await readFormDataWithLimit(
      request,
      MAX_COMMENT_ATTACHMENTS_REQUEST_BYTES,
    );
    if (!formResult.ok) {
      if (formResult.reason === "too_large") {
        return apiError(
          "VALIDATION_FAILED",
          `Ukuran total unggahan melebihi batas maksimal ${formatReferenceBytes(MAX_COMMENT_ATTACHMENTS_REQUEST_BYTES)}.`,
          413,
        );
      }
      return apiError(
        "VALIDATION_FAILED",
        "Body unggahan harus berupa multipart/form-data yang valid.",
        400,
      );
    }
    const formData = formResult.formData;

    const rawTargets = formData.get("targets");
    if (typeof rawTargets === "string" && rawTargets.trim()) {
      let parsedTargetsJson: unknown;
      try {
        parsedTargetsJson = JSON.parse(rawTargets);
      } catch {
        return apiError(
          "VALIDATION_FAILED",
          "Format daftar target area (targets) tidak valid.",
          400,
        );
      }
      rawPayload = {
        targets: parsedTargetsJson,
        text: formData.get("text"),
      };
    } else {
      let rectObj: unknown = undefined;
      const rawRect = formData.get("rect");
      if (typeof rawRect === "string" && rawRect.trim()) {
        try {
          rectObj = JSON.parse(rawRect);
        } catch {
          return apiError(
            "VALIDATION_FAILED",
            "Format koordinat area (rect) tidak valid.",
            400,
          );
        }
      }

      rawPayload = {
        vk_id: formData.get("vk_id"),
        tag: formData.get("tag"),
        text_snippet:
          typeof formData.get("text_snippet") === "string"
            ? formData.get("text_snippet")
            : "",
        rect: rectObj,
        text: formData.get("text"),
      };
    }

    const rawFiles = [
      ...formData.getAll("files"),
      ...formData.getAll("file"),
    ].filter((entry): entry is File => entry instanceof File);

    if (rawFiles.length > MAX_COMMENT_ATTACHMENTS) {
      return apiError(
        "VALIDATION_FAILED",
        `Maksimal ${MAX_COMMENT_ATTACHMENTS} file lampiran per instruksi.`,
        400,
      );
    }

    let totalAttachmentBytes = 0;
    for (const file of rawFiles) {
      if (file.size > MAX_COMMENT_ATTACHMENT_BYTES) {
        return apiError(
          "VALIDATION_FAILED",
          `File "${file.name || "lampiran"}" (${formatReferenceBytes(file.size)}) melebihi batas maksimal 5 MB per file.`,
          400,
        );
      }
      totalAttachmentBytes += file.size;
      if (totalAttachmentBytes > MAX_COMMENT_ATTACHMENTS_REQUEST_BYTES) {
        return apiError(
          "VALIDATION_FAILED",
          `Ukuran total unggahan melebihi batas maksimal ${formatReferenceBytes(MAX_COMMENT_ATTACHMENTS_REQUEST_BYTES)}.`,
          413,
        );
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const extracted = validateAndExtractCommentAttachment({
        filename: file.name || "lampiran",
        mimeType: file.type,
        bytes,
      });
      if (!extracted.ok) {
        return apiError("VALIDATION_FAILED", extracted.message, 400);
      }
      parsedAttachments.push({
        filename: extracted.filename,
        mimeType: extracted.mimeType,
        kind: extracted.kind,
        sizeBytes: extracted.sizeBytes,
        dataBase64: extracted.dataBase64,
        textContent: extracted.textContent,
      });
    }
  } else {
    const bodyResult = await parseJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;
    rawPayload = bodyResult.data;
  }

  const parsed = parseCreateDesignCommentPayload(rawPayload);
  if (!parsed.success) {
    return apiError("VALIDATION_FAILED", parsed.message, 400);
  }

  if (parsed.data.targets.length === 1) {
    const single = parsed.data.targets[0]!;
    const created = await createDesignCommentTx({
      userId: session.user.id,
      projectId: id,
      pageKey: parsedKey.data,
      vkId: single.vk_id,
      tag: single.tag,
      textSnippet: single.text_snippet,
      rect: single.rect,
      text: parsed.data.text,
      attachments: parsedAttachments,
    });

    if (!created.ok) {
      const status =
        created.code === "CONFLICT"
          ? 409
          : created.code === "VALIDATION_FAILED"
            ? 400
            : 404;
      return apiError(created.code, created.message, status);
    }

    return NextResponse.json(
      { comment: created.comment, comments: [created.comment] },
      { status: 201, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const created = await createDesignCommentsBatchTx({
    userId: session.user.id,
    projectId: id,
    pageKey: parsedKey.data,
    targets: parsed.data.targets.map((t) => ({
      vkId: t.vk_id,
      tag: t.tag,
      textSnippet: t.text_snippet,
      rect: t.rect,
    })),
    text: parsed.data.text,
    attachments: parsedAttachments,
  });

  if (!created.ok) {
    const status =
      created.code === "CONFLICT"
        ? 409
        : created.code === "VALIDATION_FAILED"
          ? 400
          : 404;
    return apiError(created.code, created.message, status);
  }

  return NextResponse.json(
    {
      comment: created.comments[0],
      comments: created.comments,
    },
    { status: 201, headers: { "Cache-Control": "private, no-store" } },
  );
}
