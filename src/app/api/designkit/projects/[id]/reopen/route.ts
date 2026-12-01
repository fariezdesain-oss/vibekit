import { NextResponse } from "next/server";
import { completeOrReopenDesignTx } from "@/db/repositories/design-pages-repo";
import {
  apiError,
  DEFAULT_JSON_BODY_MAX_BYTES,
  isValidUuid,
} from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { verifySameOriginMutation } from "@/lib/csrf";
import { reopenDesignSchema, type ReopenDesignInput } from "@/lib/schemas/design";
import { readRequestTextWithLimit } from "@/mcp/http-body";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!verifySameOriginMutation(request.headers, request)) {
    return apiError("FORBIDDEN", "Permintaan dari origin lain ditolak.", 403);
  }

  const session = await requireSession({ disableCookieCache: true });
  if (!session) return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);

  const { id } = await context.params;
  if (!isValidUuid(id)) return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);

  const rawBody = await readRequestTextWithLimit(
    request,
    DEFAULT_JSON_BODY_MAX_BYTES,
  );
  if (!rawBody.ok) {
    return apiError(
      "PAYLOAD_TOO_LARGE",
      `Ukuran body JSON melebihi batas maksimal ${Math.round(DEFAULT_JSON_BODY_MAX_BYTES / 1024)} KB.`,
      413,
    );
  }

  let parsedBody: ReopenDesignInput | undefined;
  if (rawBody.text.trim().length > 0) {
    let rawJson: unknown;
    try {
      rawJson = JSON.parse(rawBody.text);
    } catch {
      return apiError("VALIDATION_FAILED", "Body JSON tidak valid.", 400);
    }
    const validated = reopenDesignSchema.safeParse(rawJson);
    if (!validated.success) {
      return apiError(
        "VALIDATION_FAILED",
        validated.error.issues[0]?.message ?? "Data revisi tidak valid.",
        400,
      );
    }
    parsedBody = validated.data;
  }

  const res = await completeOrReopenDesignTx({
    userId: session.user.id,
    projectId: id,
    action: "reopen",
    ...(parsedBody?.page_keys ? { pageKeys: parsedBody.page_keys } : {}),
    ...(parsedBody?.note ? { note: parsedBody.note } : {}),
  });
  if (!res.ok) {
    const status =
      res.code === "VALIDATION_FAILED"
        ? 400
        : res.code === "CONFLICT"
          ? 409
          : 404;
    return apiError(res.code, res.message, status);
  }

  return NextResponse.json(
    { design: res.design, revisedPages: res.revisedPages },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

